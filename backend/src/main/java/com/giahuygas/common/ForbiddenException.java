package com.GiaHuyGas.common;

import org.springframework.http.HttpStatus;

/** Đã xác thực nhưng không được phép (HTTP 403). */
public class ForbiddenException extends BusinessException {

    public ForbiddenException(String code, String message) {
        super(HttpStatus.FORBIDDEN, code, message);
    }
}
