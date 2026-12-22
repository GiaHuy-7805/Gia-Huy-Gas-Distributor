package com.giahuygas.security;

import org.springframework.boot.context.properties.ConfigurationProperties;

/** Cấu hình JWT, đọc từ app.jwt.* trong application.yml. */
@ConfigurationProperties(prefix = "app.jwt")
public record JwtProperties(String secret, long accessTtlMinutes, long refreshTtlDays, String issuer) {
}
