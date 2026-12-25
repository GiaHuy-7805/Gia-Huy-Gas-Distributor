package com.giahuygas.user;

import com.giahuygas.common.ApiResponse;
import com.giahuygas.common.PageResponse;
import com.giahuygas.security.AppUserDetails;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@RestController
@RequestMapping("/api/v1/users")
@Tag(name = "Users", description = "Quản lý tài khoản ADMIN và MANAGER")
public class UserController {

    private final UserService userService;

    public UserController(UserService userService) {
        this.userService = userService;
    }

    @GetMapping
    @PreAuthorize("hasAuthority('USER_READ')")
    @Operation(summary = "Danh sách tài khoản người dùng")
    public ApiResponse<PageResponse<UserService.UserResponse>> list(
            @RequestParam(required = false) String search,
            @RequestParam(required = false) String role,
            @RequestParam(required = false) String status,
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "20") int pageSize) {
        return ApiResponse.ok(userService.list(search, role, status, page, pageSize));
    }

    @PostMapping
    @PreAuthorize("hasAuthority('USER_WRITE')")
    @Operation(summary = "Tạo tài khoản ADMIN/MANAGER mới")
    public ApiResponse<UserService.UserResponse> create(
            @Valid @RequestBody UserService.CreateUserRequest request,
            @AuthenticationPrincipal AppUserDetails principal) {
        return ApiResponse.ok("Đã tạo tài khoản", userService.create(request, principal.getId()));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAuthority('USER_WRITE')")
    @Operation(summary = "Cập nhật thông tin tài khoản")
    public ApiResponse<UserService.UserResponse> update(
            @PathVariable UUID id,
            @Valid @RequestBody UserService.UpdateUserRequest request,
            @AuthenticationPrincipal AppUserDetails principal) {
        return ApiResponse.ok("Đã cập nhật tài khoản", userService.updateProfile(id, request, principal.getId()));
    }

    @PatchMapping("/{id}/roles")
    @PreAuthorize("hasAuthority('USER_WRITE')")
    @Operation(summary = "Đổi vai trò tài khoản")
    public ApiResponse<UserService.UserResponse> changeRoles(
            @PathVariable UUID id,
            @Valid @RequestBody UserService.ChangeRolesRequest request,
            @AuthenticationPrincipal AppUserDetails principal) {
        return ApiResponse.ok("Đã đổi vai trò", userService.changeRoles(id, request, principal.getId()));
    }

    @PostMapping("/{id}/lock")
    @PreAuthorize("hasAuthority('USER_WRITE')")
    @Operation(summary = "Khóa tài khoản và thu hồi mọi phiên đăng nhập")
    public ApiResponse<UserService.UserResponse> lock(
            @PathVariable UUID id,
            @Valid @RequestBody UserService.StatusActionRequest request,
            @AuthenticationPrincipal AppUserDetails principal) {
        return ApiResponse.ok("Đã khóa tài khoản", userService.lock(id, request, principal.getId()));
    }

    @PostMapping("/{id}/unlock")
    @PreAuthorize("hasAuthority('USER_WRITE')")
    @Operation(summary = "Mở khóa tài khoản")
    public ApiResponse<UserService.UserResponse> unlock(
            @PathVariable UUID id,
            @Valid @RequestBody UserService.StatusActionRequest request,
            @AuthenticationPrincipal AppUserDetails principal) {
        return ApiResponse.ok("Đã mở khóa tài khoản", userService.unlock(id, request, principal.getId()));
    }
}
