package com.GiaHuyGas.common;

import org.springframework.http.HttpStatus;

/** Dữ liệu gửi lên không hợp lệ (HTTP 400). */
public class InvalidRequestException extends BusinessException {

    public InvalidRequestException(String code, String message) {
        super(HttpStatus.BAD_REQUEST, code, message);
    }
}
