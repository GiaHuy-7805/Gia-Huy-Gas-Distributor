package com.tiem.config;

import io.swagger.v3.oas.annotations.OpenAPIDefinition;
import io.swagger.v3.oas.annotations.enums.SecuritySchemeType;
import io.swagger.v3.oas.annotations.info.Info;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.security.SecurityScheme;
import org.springframework.context.annotation.Configuration;

/** Thêm nút "Authorize" (Bearer JWT) vào Swagger UI. */
@Configuration
@OpenAPIDefinition(
        info = @Info(title = "Tiệm API", version = "0.1.0", description = "Hệ thống quản lý và vận hành kinh doanh Gas Gia Huy"),
        security = @SecurityRequirement(name = "bearerAuth"))
@SecurityScheme(name = "bearerAuth", type = SecuritySchemeType.HTTP, scheme = "bearer", bearerFormat = "JWT")
public class OpenApiConfig {
}
