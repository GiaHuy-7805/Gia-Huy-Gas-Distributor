package com.GiaHuyGas.auth;

import com.GiaHuyGas.common.ApiResponse;
import io.swagger.v3.oas.annotations.Hidden;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Endpoint tạm để kiểm thử phân quyền. XÓA khi bắt đầu làm module nghiệp vụ đầu tiên. */
@Hidden
@RestController
@RequestMapping("/api/demo")
public class DemoSecurityController {

    @GetMapping("/admin")
    @PreAuthorize("hasRole('ADMIN')")
    public ApiResponse<String> adminOnly() {
        return ApiResponse.ok("Chỉ ADMIN thấy được");
    }

    @GetMapping("/report")
    @PreAuthorize("hasAuthority('REPORT_READ')")
    public ApiResponse<String> report() {
        return ApiResponse.ok("Có quyền REPORT_READ");
    }
}
