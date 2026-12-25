package com.giahuygas.auth;

import com.giahuygas.security.JwtProperties;
import com.giahuygas.auth.dto.MeResponse;
import com.giahuygas.auth.dto.TokenResponse;
import com.giahuygas.security.AppUserDetails;
import com.giahuygas.security.JwtService;
import com.giahuygas.common.BusinessException;
import com.giahuygas.common.ForbiddenException;
import com.giahuygas.common.UnauthorizedException;
import com.giahuygas.user.User;
import com.giahuygas.user.UserRepository;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Base64;
import java.util.HexFormat;
import java.util.UUID;
import java.util.regex.Pattern;

@Service
public class AuthService {

    private static final Pattern HAS_LETTER = Pattern.compile(".*\\p{L}.*");
    private static final Pattern HAS_DIGIT = Pattern.compile(".*\\d.*");

    private final UserRepository userRepository;
    private final RefreshTokenRepository refreshTokenRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final JwtProperties jwtProperties;
    private final SecureRandom secureRandom = new SecureRandom();
    /** Băm giả để thời gian phản hồi khi sai tên đăng nhập gần bằng khi sai mật khẩu. */
    private final String dummyHash;

    public AuthService(UserRepository userRepository,
                       RefreshTokenRepository refreshTokenRepository,
                       PasswordEncoder passwordEncoder,
                       JwtService jwtService,
                       JwtProperties jwtProperties) {
        this.userRepository = userRepository;
        this.refreshTokenRepository = refreshTokenRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.jwtProperties = jwtProperties;
        this.dummyHash = passwordEncoder.encode("dummy-password-for-timing");
    }

    @Transactional
    public TokenResponse login(String username, String password, String deviceInfo) {
        User user = userRepository.findByUsernameIgnoreCase(username.trim()).orElse(null);
        if (user == null) {
            passwordEncoder.matches(password, dummyHash);
            throw invalidCredentials();
        }
        if (!passwordEncoder.matches(password, user.getPasswordHash())) {
            throw invalidCredentials();
        }
        if (!user.isEnabled()) {
            throw new ForbiddenException("ACCOUNT_DISABLED", "Tài khoản đã bị khóa");
        }
        user.setLastLoginAt(Instant.now());
        return issueTokens(user, deviceInfo);
    }

    /**
     * Xoay vòng refresh token. Token đã bị thu hồi mà vẫn bị dùng lại => nghi bị đánh cắp,
     * thu hồi toàn bộ phiên của người dùng. noRollbackFor để việc thu hồi vẫn được lưu dù ném lỗi 401.
     */
    @Transactional(noRollbackFor = UnauthorizedException.class)
    public TokenResponse refresh(String rawRefreshToken, String deviceInfo) {
        RefreshToken stored = refreshTokenRepository.findByTokenHash(hash(rawRefreshToken))
                .orElseThrow(() -> new UnauthorizedException("REFRESH_TOKEN_INVALID", "Refresh token không hợp lệ"));
        Instant now = Instant.now();
        if (stored.getRevokedAt() != null) {
            revokeAll(stored.getUserId(), now);
            throw new UnauthorizedException("REFRESH_TOKEN_REUSED", "Phiên đăng nhập không còn hiệu lực, vui lòng đăng nhập lại");
        }
        if (stored.getExpiresAt().isBefore(now)) {
            stored.setRevokedAt(now);
            throw new UnauthorizedException("REFRESH_TOKEN_EXPIRED", "Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại");
        }
        User user = userRepository.findById(stored.getUserId())
                .orElseThrow(() -> new UnauthorizedException("REFRESH_TOKEN_INVALID", "Refresh token không hợp lệ"));
        if (!user.isEnabled()) {
            revokeAll(user.getId(), now);
            throw new ForbiddenException("ACCOUNT_DISABLED", "Tài khoản đã bị khóa");
        }
        stored.setRevokedAt(now);
        return issueTokens(user, deviceInfo);
    }

    /** Đăng xuất: thu hồi refresh token, gọi lại nhiều lần vẫn thành công. */
    @Transactional
    public void logout(String rawRefreshToken) {
        refreshTokenRepository.findByTokenHash(hash(rawRefreshToken)).ifPresent(token -> {
            if (token.getRevokedAt() == null) {
                token.setRevokedAt(Instant.now());
            }
        });
    }

    @Transactional
    public TokenResponse changePassword(UUID userId, String currentPassword, String newPassword, String deviceInfo) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new UnauthorizedException("UNAUTHENTICATED", "Chưa đăng nhập"));
        if (!passwordEncoder.matches(currentPassword, user.getPasswordHash())) {
            throw new BusinessException(org.springframework.http.HttpStatus.UNPROCESSABLE_ENTITY,
                    "CURRENT_PASSWORD_WRONG", "Mật khẩu hiện tại không đúng");
        }
        if (!HAS_LETTER.matcher(newPassword).matches() || !HAS_DIGIT.matcher(newPassword).matches()) {
            throw new BusinessException(org.springframework.http.HttpStatus.UNPROCESSABLE_ENTITY,
                    "WEAK_PASSWORD", "Mật khẩu mới phải gồm cả chữ và số");
        }
        // BCrypt chỉ nhận tối đa 72 byte; chữ có dấu chiếm nhiều byte hơn một.
        if (newPassword.getBytes(StandardCharsets.UTF_8).length > 72) {
            throw new BusinessException("PASSWORD_TOO_LONG", "Mật khẩu mới quá dài (tối đa 72 byte)");
        }
        if (passwordEncoder.matches(newPassword, user.getPasswordHash())) {
            throw new BusinessException(org.springframework.http.HttpStatus.UNPROCESSABLE_ENTITY,
                    "PASSWORD_UNCHANGED", "Mật khẩu mới phải khác mật khẩu hiện tại");
        }
        user.setPasswordHash(passwordEncoder.encode(newPassword));
        user.setMustChangePassword(false);
        revokeAll(userId, Instant.now());
        return issueTokens(user, deviceInfo);
    }

    private TokenResponse issueTokens(User user, String deviceInfo) {
        Instant now = Instant.now();
        String rawRefresh = newRefreshToken();
        RefreshToken entity = new RefreshToken();
        entity.setUserId(user.getId());
        entity.setTokenHash(hash(rawRefresh));
        entity.setDeviceInfo(truncate(deviceInfo, 255));
        entity.setCreatedAt(now);
        entity.setExpiresAt(now.plus(jwtProperties.refreshTtlDays(), ChronoUnit.DAYS));
        refreshTokenRepository.save(entity);

        String access = jwtService.generateAccessToken(user.getId(), user.getUsername());
        MeResponse me = MeResponse.from(AppUserDetails.from(user));
        return new TokenResponse(access, rawRefresh, "Bearer", jwtService.accessTtlSeconds(), user.isMustChangePassword(), me);
    }

    private void revokeAll(UUID userId, Instant at) {
        refreshTokenRepository.findByUserIdAndRevokedAtIsNull(userId).forEach(t -> t.setRevokedAt(at));
    }

    private String newRefreshToken() {
        byte[] bytes = new byte[32];
        secureRandom.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    private static String hash(String raw) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            return HexFormat.of().formatHex(digest.digest(raw.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }

    private static String truncate(String value, int max) {
        if (value == null) {
            return null;
        }
        return value.length() <= max ? value : value.substring(0, max);
    }

    private static UnauthorizedException invalidCredentials() {
        return new UnauthorizedException("INVALID_CREDENTIALS", "Tên đăng nhập hoặc mật khẩu không đúng");
    }
}
