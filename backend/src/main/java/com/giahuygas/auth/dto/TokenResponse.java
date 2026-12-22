package com.giahuygas.auth.dto;

/** expiresIn: số giây còn hiệu lực của accessToken. */
public record TokenResponse(
        String accessToken,
        String refreshToken,
        String tokenType,
        long expiresIn,
        boolean mustChangePassword,
        MeResponse user) {
}
