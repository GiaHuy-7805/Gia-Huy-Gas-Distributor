package com.giahuygas.common;

import org.springframework.http.HttpStatus;

import java.time.Instant;
import java.util.List;

public record ApiErrorResponse(boolean success, ErrorBody error, Instant timestamp) {

    public record ErrorBody(String code, String message, List<FieldDetail> details) {
    }

    public record FieldDetail(String field, String message) {
    }

    public static ApiErrorResponse of(String code, String message) {
        return of(code, message, List.of());
    }

    public static ApiErrorResponse of(String code, String message, List<FieldDetail> details) {
        return new ApiErrorResponse(false, new ErrorBody(code, message, details), Instant.now());
    }

    public static ApiErrorResponse ofStatus(int status) {
        if (status >= 500) {
            return of("INTERNAL_ERROR", "Lỗi hệ thống, vui lòng thử lại sau");
        }
        if (status == 400) {
            return of("INVALID_REQUEST", "Yêu cầu không hợp lệ");
        }
        HttpStatus resolved = HttpStatus.resolve(status);
        String code = resolved != null ? resolved.name() : "REQUEST_ERROR";
        String message = status == 404 ? "Không tìm thấy tài nguyên" : "Không thể xử lý yêu cầu";
        return of(code, message);
    }
}
