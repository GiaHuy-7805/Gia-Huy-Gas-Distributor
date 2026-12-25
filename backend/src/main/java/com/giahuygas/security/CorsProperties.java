package com.giahuygas.security;

import org.springframework.boot.context.properties.ConfigurationProperties;

import java.util.List;

/** Danh sách nguồn (origin) frontend được phép gọi API, đọc từ app.cors.allowed-origins. */
@ConfigurationProperties(prefix = "app.cors")
public record CorsProperties(List<String> allowedOrigins) {
}
