package com.giahuygas.common;

import java.time.Instant;

public record HealthResponse(String status, Instant time) {
}
