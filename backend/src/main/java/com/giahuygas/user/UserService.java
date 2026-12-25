package com.giahuygas.user;

import com.giahuygas.audit.AuditService;
import com.giahuygas.auth.RefreshTokenRepository;
import com.giahuygas.common.BusinessException;
import com.giahuygas.common.ForbiddenException;
import com.giahuygas.common.PageResponse;
import com.giahuygas.common.ResourceNotFoundException;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

@Service
public class UserService {

    private final UserRepository userRepository;
    private final RoleRepository roleRepository;
    private final RefreshTokenRepository refreshTokenRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuditService auditService;

    public UserService(UserRepository userRepository,
                       RoleRepository roleRepository,
                       RefreshTokenRepository refreshTokenRepository,
                       PasswordEncoder passwordEncoder,
                       AuditService auditService) {
        this.userRepository = userRepository;
        this.roleRepository = roleRepository;
        this.refreshTokenRepository = refreshTokenRepository;
        this.passwordEncoder = passwordEncoder;
        this.auditService = auditService;
    }

    @Transactional(readOnly = true)
    public PageResponse<UserResponse> list(String search, String roleCode, String status, int page, int pageSize) {
        int safePage = Math.max(1, page);
        int safeSize = Math.min(Math.max(1, pageSize), 100);
        String needle = search == null ? "" : search.trim().toLowerCase();
        List<UserResponse> filtered = userRepository.findAll().stream()
                .filter(u -> needle.isEmpty()
                        || u.getUsername().toLowerCase().contains(needle)
                        || u.getFullName().toLowerCase().contains(needle)
                        || (u.getPhone() != null && u.getPhone().contains(needle)))
                .filter(u -> roleCode == null || roleCode.isBlank() || "ALL".equalsIgnoreCase(roleCode)
                        || u.getRoles().stream().anyMatch(r -> r.getCode().equalsIgnoreCase(roleCode)))
                .filter(u -> status == null || status.isBlank() || "ALL".equalsIgnoreCase(status)
                        || u.getStatus().equalsIgnoreCase(status))
                .sorted(Comparator.comparing(User::getFullName, String.CASE_INSENSITIVE_ORDER))
                .map(UserResponse::from)
                .toList();
        int start = Math.min((safePage - 1) * safeSize, filtered.size());
        int end = Math.min(start + safeSize, filtered.size());
        return new PageResponse<>(filtered.subList(start, end), filtered.size(), safePage, safeSize);
    }

    @Transactional
    public UserResponse create(CreateUserRequest request, UUID actorId) {
        String username = request.username().trim();
        if (userRepository.findByUsernameIgnoreCase(username).isPresent()) {
            throw new BusinessException(HttpStatus.CONFLICT, "USERNAME_TAKEN", "Tên đăng nhập đã tồn tại");
        }
        Set<Role> roles = resolveRoles(request.roles());
        User user = new User();
        user.setUsername(username);
        user.setPasswordHash(passwordEncoder.encode(request.password()));
        user.setFullName(request.fullName().trim());
        user.setPhone(blankToNull(request.phone()));
        user.setEmail(blankToNull(request.email()));
        user.setStatus(User.STATUS_ACTIVE);
        user.setMustChangePassword(true);
        user.getRoles().addAll(roles);
        User saved = userRepository.save(user);
        auditService.record(actorId, "USER_CREATE", "user", saved.getId().toString(), null,
                Map.of("username", saved.getUsername(), "roles", request.roles()));
        return UserResponse.from(saved);
    }

    @Transactional
    public UserResponse updateProfile(UUID id, UpdateUserRequest request, UUID actorId) {
        User user = findUser(id, request.version());
        Map<String, Object> before = Map.of("fullName", user.getFullName(), "phone", String.valueOf(user.getPhone()));
        user.setFullName(request.fullName().trim());
        user.setPhone(blankToNull(request.phone()));
        user.setEmail(blankToNull(request.email()));
        User saved = userRepository.save(user);
        auditService.record(actorId, "USER_UPDATE", "user", saved.getId().toString(), before,
                Map.of("fullName", saved.getFullName(), "phone", String.valueOf(saved.getPhone())));
        return UserResponse.from(saved);
    }

    @Transactional
    public UserResponse changeRoles(UUID id, ChangeRolesRequest request, UUID actorId) {
        if (id.equals(actorId)) {
            throw new ForbiddenException("SELF_ACTION_FORBIDDEN", "Bạn không thể tự đổi vai trò của chính mình");
        }
        User user = findUser(id, request.version());
        Set<Role> nextRoles = resolveRoles(request.roles());
        boolean removingAdmin = isActiveAdmin(user) && nextRoles.stream().noneMatch(r -> "ADMIN".equals(r.getCode()));
        if (removingAdmin && countActiveAdmins() <= 1) {
            throw new BusinessException("LAST_ADMIN_REQUIRED", "Hệ thống phải luôn còn ít nhất một Chủ cửa hàng (ADMIN) đang hoạt động");
        }
        List<String> oldRoles = user.getRoles().stream().map(Role::getCode).sorted().toList();
        user.getRoles().clear();
        user.getRoles().addAll(nextRoles);
        User saved = userRepository.save(user);
        auditService.record(actorId, "USER_CHANGE_ROLES", "user", saved.getId().toString(),
                Map.of("roles", oldRoles), Map.of("roles", request.roles(), "reason", String.valueOf(request.reason())));
        return UserResponse.from(saved);
    }

    @Transactional
    public UserResponse lock(UUID id, StatusActionRequest request, UUID actorId) {
        if (id.equals(actorId)) {
            throw new ForbiddenException("SELF_ACTION_FORBIDDEN", "Bạn không thể tự khóa tài khoản của chính mình");
        }
        User user = findUser(id, request.version());
        if (User.STATUS_LOCKED.equals(user.getStatus())) {
            throw new BusinessException("NO_CHANGE", "Tài khoản này đã bị khóa");
        }
        if (isActiveAdmin(user) && countActiveAdmins() <= 1) {
            throw new BusinessException("LAST_ADMIN_REQUIRED", "Không thể khóa Chủ cửa hàng (ADMIN) duy nhất đang hoạt động");
        }
        user.setStatus(User.STATUS_LOCKED);
        Instant now = Instant.now();
        refreshTokenRepository.findByUserIdAndRevokedAtIsNull(user.getId()).forEach(t -> t.setRevokedAt(now));
        User saved = userRepository.save(user);
        auditService.record(actorId, "USER_LOCK", "user", saved.getId().toString(),
                Map.of("status", User.STATUS_ACTIVE), Map.of("status", User.STATUS_LOCKED, "reason", String.valueOf(request.reason())));
        return UserResponse.from(saved);
    }

    @Transactional
    public UserResponse unlock(UUID id, StatusActionRequest request, UUID actorId) {
        User user = findUser(id, request.version());
        if (User.STATUS_ACTIVE.equals(user.getStatus())) {
            throw new BusinessException("NO_CHANGE", "Tài khoản này đang hoạt động");
        }
        user.setStatus(User.STATUS_ACTIVE);
        User saved = userRepository.save(user);
        auditService.record(actorId, "USER_UNLOCK", "user", saved.getId().toString(),
                Map.of("status", User.STATUS_LOCKED), Map.of("status", User.STATUS_ACTIVE));
        return UserResponse.from(saved);
    }

    private User findUser(UUID id, Long expectedVersion) {
        User user = userRepository.findById(id).orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy người dùng"));
        if (expectedVersion != null && user.getVersion() != expectedVersion) {
            throw new BusinessException(HttpStatus.CONFLICT, "CONFLICT", "Hồ sơ vừa được người khác thay đổi, vui lòng tải lại");
        }
        return user;
    }

    private Set<Role> resolveRoles(List<String> codes) {
        Set<Role> roles = new HashSet<>();
        for (String code : codes) {
            Role role = roleRepository.findByCode(code.trim().toUpperCase())
                    .orElseThrow(() -> new BusinessException("INVALID_ROLE", "Vai trò không hợp lệ: " + code));
            roles.add(role);
        }
        return roles;
    }

    private boolean isActiveAdmin(User user) {
        return user.isEnabled() && user.getRoles().stream().anyMatch(r -> "ADMIN".equals(r.getCode()));
    }

    private long countActiveAdmins() {
        return userRepository.findAll().stream().filter(this::isActiveAdmin).count();
    }

    private static String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }

    public record UserResponse(
            UUID id,
            String username,
            String fullName,
            String phone,
            String email,
            List<String> roles,
            String accountStatus,
            boolean mustChangePassword,
            Instant lastLoginAt,
            long version
    ) {
        public static UserResponse from(User user) {
            return new UserResponse(
                    user.getId(),
                    user.getUsername(),
                    user.getFullName(),
                    user.getPhone(),
                    user.getEmail(),
                    user.getRoles().stream().map(Role::getCode).sorted().toList(),
                    user.getStatus(),
                    user.isMustChangePassword(),
                    user.getLastLoginAt(),
                    user.getVersion()
            );
        }
    }

    public record CreateUserRequest(
            @NotBlank @Size(min = 3, max = 50) String username,
            @NotBlank @Size(min = 8, max = 72) String password,
            @NotBlank @Size(max = 150) String fullName,
            @Size(max = 20) String phone,
            @Size(max = 150) String email,
            @NotEmpty List<String> roles
    ) {
    }

    public record UpdateUserRequest(
            @NotBlank @Size(max = 150) String fullName,
            @Size(max = 20) String phone,
            @Size(max = 150) String email,
            Long version
    ) {
    }

    public record ChangeRolesRequest(
            @NotEmpty List<String> roles,
            @Size(max = 255) String reason,
            Long version
    ) {
    }

    public record StatusActionRequest(
            @Size(max = 255) String reason,
            Long version
    ) {
    }
}
