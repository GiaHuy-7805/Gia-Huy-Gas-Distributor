package com.giahuygas.auth.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record RefreshRequest(
        @NotBlank(message = "Thiếu refresh token")
        @Size(max = 200, message = "Refresh token không hợp lệ")
        String refreshToken) {
}
