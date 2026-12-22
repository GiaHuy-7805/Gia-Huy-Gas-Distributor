package com.giahuygas;

import org.junit.jupiter.api.BeforeAll;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;
import org.testcontainers.containers.PostgreSQLContainer;

import java.util.TimeZone;

/**
 * Nền chung cho test tích hợp. Mặc định dùng Testcontainers (postgres:16).
 * Nếu đặt biến môi trường TEST_DB_URL thì dùng DB có sẵn (dự phòng khi Testcontainers không chạy được).
 */
@SpringBootTest
@AutoConfigureMockMvc
@Transactional
public abstract class AbstractIntegrationTest {

    private static final String EXTERNAL_URL = System.getenv("TEST_DB_URL");
    private static PostgreSQLContainer<?> container;

    static {
        TimeZone.setDefault(TimeZone.getTimeZone("UTC"));
        if (EXTERNAL_URL == null) {
            container = new PostgreSQLContainer<>("postgres:16");
            container.start();
        }
    }

    @DynamicPropertySource
    static void datasource(DynamicPropertyRegistry registry) {
        if (EXTERNAL_URL != null) {
            registry.add("spring.datasource.url", () -> EXTERNAL_URL);
            registry.add("spring.datasource.username", () -> envOr("TEST_DB_USERNAME", "gas_gia_huy"));
            registry.add("spring.datasource.password", () -> envOr("TEST_DB_PASSWORD", "gas_gia_huy_dev_123"));
        } else {
            registry.add("spring.datasource.url", container::getJdbcUrl);
            registry.add("spring.datasource.username", container::getUsername);
            registry.add("spring.datasource.password", container::getPassword);
        }
    }

    private static String envOr(String name, String fallback) {
        String v = System.getenv(name);
        return v == null ? fallback : v;
    }

    @Autowired
    protected MockMvc mockMvc;
}
