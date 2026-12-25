package com.giahuygas.order;

import com.giahuygas.common.ApiResponse;
import com.giahuygas.common.PageResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/shells")
@Tag(name = "Shells", description = "Theo dõi vỏ bình đang mượn và cọc vỏ lịch sử")
public class ShellController {

    private final ShellService shellService;

    public ShellController(ShellService shellService) {
        this.shellService = shellService;
    }

    @GetMapping("/debts")
    @PreAuthorize("hasAuthority('SHELL_READ')")
    @Operation(summary = "Danh sách khách hàng đang mượn vỏ bình")
    public ApiResponse<PageResponse<ShellService.ShellDebtCustomerDto>> listDebts(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) String group,
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "20") int pageSize) {
        return ApiResponse.ok(shellService.listDebtCustomers(q, group, page, pageSize));
    }

    @GetMapping("/deposits")
    @PreAuthorize("hasAuthority('SHELL_READ')")
    @Operation(summary = "Danh sách cọc vỏ cũ (chỉ lịch sử; đơn Workflow v2 không tạo cọc)")
    public ApiResponse<ShellService.DepositPageDto> listDeposits(
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "20") int pageSize) {
        return ApiResponse.ok(new ShellService.DepositPageDto(java.util.List.of(), 0, Math.max(1, page), Math.max(1, pageSize), 0, 0));
    }
}
