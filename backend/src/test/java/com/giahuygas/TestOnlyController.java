package com.giahuygas;

import com.giahuygas.common.ApiResponse;
import com.giahuygas.common.BusinessException;
import com.giahuygas.common.ResourceNotFoundException;
import io.swagger.v3.oas.annotations.Hidden;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Chỉ có trong classpath test: kiểm thử phân quyền và khuôn lỗi. */
@Hidden
@RestController
@RequestMapping("/api/v1/test-only")
public class TestOnlyController {

    @GetMapping("/admin")
    @PreAuthorize("hasRole('ADMIN')")
    public ApiResponse<String> adminOnly() {
        return ApiResponse.ok("admin");
    }

    @GetMapping("/report")
    @PreAuthorize("hasAuthority('REPORT_READ')")
    public ApiResponse<String> report() {
        return ApiResponse.ok("report");
    }

    @GetMapping("/user-write")
    @PreAuthorize("hasAuthority('USER_WRITE')")
    public ApiResponse<String> userWrite() {
        return ApiResponse.ok("user-write");
    }

    @GetMapping("/number/{value}")
    public ApiResponse<Integer> number(@PathVariable("value") int value) {
        return ApiResponse.ok(value);
    }

    @GetMapping("/not-found")
    public ApiResponse<Void> notFound() {
        throw new ResourceNotFoundException("Không tìm thấy");
    }

    @GetMapping("/conflict")
    public ApiResponse<Void> conflict() {
        throw new DataIntegrityViolationException("chi-tiet-noi-bo");
    }

    @GetMapping("/rule")
    public ApiResponse<Void> rule() {
        throw new BusinessException("RULE_BROKEN", "Vi phạm quy tắc");
    }

    @GetMapping("/boom")
    public ApiResponse<Void> boom() {
        throw new IllegalStateException("chi-tiet-noi-bo");
    }
}
