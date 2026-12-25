package com.giahuygas.auth;

import com.giahuygas.auth.dto.ChangePasswordRequest;
import com.giahuygas.auth.dto.LoginRequest;
import com.giahuygas.auth.dto.MeResponse;
import com.giahuygas.auth.dto.RefreshRequest;
import com.giahuygas.auth.dto.TokenResponse;
import com.giahuygas.security.AppUserDetails;
import com.giahuygas.common.ApiResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirements;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpHeaders;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/auth")
@Tag(name = "Auth", description = "Đăng nhập, làm mới phiên, đăng xuất, đổi mật khẩu")
public class AuthController {

    private final AuthService authService;

    public AuthController(AuthService authService) {
        this.authService = authService;
    }

    @PostMapping("/login")
    @SecurityRequirements
    @Operation(summary = "Đăng nhập bằng tên đăng nhập và mật khẩu")
    public ApiResponse<TokenResponse> login(@Valid @RequestBody LoginRequest request,
                                            @RequestHeader(value = HttpHeaders.USER_AGENT, required = false) String userAgent) {
        return ApiResponse.ok(authService.login(request.username(), request.password(), userAgent));
    }

    @PostMapping("/refresh")
    @SecurityRequirements
    @Operation(summary = "Đổi refresh token lấy cặp token mới (refresh token chỉ dùng được một lần)")
    public ApiResponse<TokenResponse> refresh(@Valid @RequestBody RefreshRequest request,
                                              @RequestHeader(value = HttpHeaders.USER_AGENT, required = false) String userAgent) {
        return ApiResponse.ok(authService.refresh(request.refreshToken(), userAgent));
    }

    @PostMapping("/logout")
    @Operation(summary = "Đăng xuất, thu hồi refresh token")
    public ApiResponse<Void> logout(@Valid @RequestBody RefreshRequest request) {
        authService.logout(request.refreshToken());
        return ApiResponse.ok("Đã đăng xuất", null);
    }

    @GetMapping("/me")
    @Operation(summary = "Thông tin người dùng hiện tại và danh sách quyền")
    public ApiResponse<MeResponse> me(@AuthenticationPrincipal AppUserDetails principal) {
        return ApiResponse.ok(MeResponse.from(principal));
    }

    @PostMapping("/change-password")
    @Operation(summary = "Đổi mật khẩu (bắt buộc ở lần đăng nhập đầu), trả về cặp token mới")
    public ApiResponse<TokenResponse> changePassword(@AuthenticationPrincipal AppUserDetails principal,
                                                     @Valid @RequestBody ChangePasswordRequest request,
                                                     @RequestHeader(value = HttpHeaders.USER_AGENT, required = false) String userAgent) {
        return ApiResponse.ok("Đổi mật khẩu thành công",
                authService.changePassword(principal.getId(), request.currentPassword(), request.newPassword(), userAgent));
    }
}
