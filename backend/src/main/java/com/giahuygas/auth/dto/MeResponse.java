package com.GiaHuyGas.auth.dto;

import com.GiaHuyGas.security.AppUserDetails;

import java.util.List;
import java.util.UUID;

/** Thông tin người dùng hiện tại, dùng để frontend dựng menu theo quyền. */
public record MeResponse(
        UUID id,
        String username,
        String fullName,
        List<String> roles,
        List<String> permissions,
        boolean mustChangePassword) {

    public static MeResponse from(AppUserDetails details) {
        return new MeResponse(
                details.getId(),
                details.getUsername(),
                details.getFullName(),
                details.getRoles(),
                details.getPermissions(),
                details.isMustChangePassword());
    }
}
