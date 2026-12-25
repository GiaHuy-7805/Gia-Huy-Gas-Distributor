package com.giahuygas.common;

import java.time.Instant;

/** Khuôn response khi thành công. Khi lỗi dùng {@link ApiErrorResponse}. */
public record ApiResponse<T>(boolean success, T data, String message, Instant timestamp) {

    public static <T> ApiResponse<T> ok(T data) {
        return ok("OK", data);
    }

    public static <T> ApiResponse<T> ok(String message, T data) {
        return new ApiResponse<>(true, data, message, Instant.now());
    }
}
