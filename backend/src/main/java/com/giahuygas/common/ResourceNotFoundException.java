package com.GiaHuyGas.common;

import org.springframework.http.HttpStatus;

/** Không tìm thấy dữ liệu (HTTP 404). */
public class ResourceNotFoundException extends BusinessException {

    public ResourceNotFoundException(String message) {
        super(HttpStatus.NOT_FOUND, "NOT_FOUND", message);
    }
}
