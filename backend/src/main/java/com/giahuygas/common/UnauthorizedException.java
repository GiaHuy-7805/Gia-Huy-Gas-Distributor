package com.giahuygas.common;

import org.springframework.http.HttpStatus;

/** Chưa xác thực hoặc thông tin xác thực sai (HTTP 401). */
public class UnauthorizedException extends BusinessException {

    public UnauthorizedException(String code, String message) {
        super(HttpStatus.UNAUTHORIZED, code, message);
    }
}
