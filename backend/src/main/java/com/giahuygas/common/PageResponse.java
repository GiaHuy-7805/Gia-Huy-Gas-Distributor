package com.giahuygas.common;

import java.util.List;

/** Kết quả phân trang thống nhất cho mọi endpoint danh sách. */
public record PageResponse<T>(List<T> items, long total, int page, int pageSize) {
}
