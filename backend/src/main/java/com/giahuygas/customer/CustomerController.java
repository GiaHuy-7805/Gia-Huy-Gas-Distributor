package com.giahuygas.customer;

import com.giahuygas.common.ApiResponse;
import com.giahuygas.common.PageResponse;
import com.giahuygas.security.AppUserDetails;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@RestController
@RequestMapping("/api/v1/customers")
@Tag(name = "Customers", description = "Khách hàng (LE, QUAN, VANG_LAI), chế độ công nợ và giá thỏa thuận")
public class CustomerController {

    private final CustomerService customerService;

    public CustomerController(CustomerService customerService) {
        this.customerService = customerService;
    }

    @GetMapping
    @PreAuthorize("hasAuthority('CUSTOMER_READ')")
    @Operation(summary = "Danh sách khách hàng kèm tổng nợ và số vỏ đang mượn")
    public ApiResponse<PageResponse<CustomerService.CustomerSummaryDto>> list(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) String group,
            @RequestParam(required = false) String status,
            @RequestParam(defaultValue = "false") boolean hasDebt,
            @RequestParam(defaultValue = "false") boolean overdue,
            @RequestParam(defaultValue = "false") boolean borrowingShell,
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "20") int pageSize) {
        return ApiResponse.ok(customerService.list(q, group, status, hasDebt, overdue, borrowingShell, page, pageSize));
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAuthority('CUSTOMER_READ')")
    @Operation(summary = "Chi tiết khách hàng, giá thỏa thuận và số dư vỏ mượn")
    public ApiResponse<CustomerService.CustomerDetailDto> get(@PathVariable UUID id) {
        return ApiResponse.ok(customerService.get(id));
    }

    @PostMapping
    @PreAuthorize("hasAuthority('CUSTOMER_WRITE')")
    @Operation(summary = "Tạo khách hàng mới")
    public ApiResponse<CustomerService.CustomerDetailDto> create(
            @Valid @RequestBody CustomerService.CustomerRequest request,
            @AuthenticationPrincipal AppUserDetails principal) {
        return ApiResponse.ok("Đã tạo khách hàng", customerService.create(request, principal.getId()));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAuthority('CUSTOMER_WRITE')")
    @Operation(summary = "Cập nhật thông tin khách hàng")
    public ApiResponse<CustomerService.CustomerDetailDto> update(
            @PathVariable UUID id,
            @Valid @RequestBody CustomerService.CustomerRequest request,
            @AuthenticationPrincipal AppUserDetails principal) {
        return ApiResponse.ok("Đã cập nhật khách hàng", customerService.update(id, request, principal.getId()));
    }

    @PatchMapping("/{id}/status")
    @PreAuthorize("hasAuthority('CUSTOMER_WRITE')")
    @Operation(summary = "Cập nhật trạng thái hoạt động của khách hàng (HOAT_DONG / NGUNG)")
    public ApiResponse<CustomerService.CustomerDetailDto> setStatus(
            @PathVariable UUID id,
            @Valid @RequestBody CustomerService.CustomerStatusRequest request,
            @AuthenticationPrincipal AppUserDetails principal) {
        return ApiResponse.ok("Đã cập nhật trạng thái khách hàng", customerService.setStatus(id, request.status(), principal.getId()));
    }

    @PatchMapping("/{id}/debt-mode")
    @PreAuthorize("hasAuthority('CUSTOMER_DEBT_MODE_WRITE')")
    @Operation(summary = "Bật/tắt chế độ công nợ THEO_KY cho khách LE/QUAN (chỉ ADMIN)")
    public ApiResponse<CustomerService.CustomerDetailDto> setDebtMode(
            @PathVariable UUID id,
            @Valid @RequestBody CustomerService.DebtModeRequest request,
            @AuthenticationPrincipal AppUserDetails principal) {
        return ApiResponse.ok("Đã cập nhật chế độ công nợ", customerService.setDebtMode(id, request.debtMode(), principal.getId()));
    }

    @PostMapping("/{id}/agreed-prices")
    @PreAuthorize("hasAuthority('CUSTOMER_PRICE_WRITE')")
    @Operation(summary = "Thêm giá thỏa thuận cho khách QUAN")
    public ApiResponse<CustomerService.CustomerDetailDto> addAgreedPrice(
            @PathVariable UUID id,
            @Valid @RequestBody CustomerService.AgreedPriceRequest request,
            @AuthenticationPrincipal AppUserDetails principal) {
        return ApiResponse.ok("Đã thêm giá thỏa thuận", customerService.addAgreedPrice(id, request, principal.getId()));
    }

    @PatchMapping("/{id}/agreed-prices/{priceId}/end")
    @PreAuthorize("hasAuthority('CUSTOMER_PRICE_WRITE')")
    @Operation(summary = "Kết thúc hiệu lực mức giá thỏa thuận")
    public ApiResponse<CustomerService.CustomerDetailDto> endAgreedPrice(
            @PathVariable UUID id,
            @PathVariable UUID priceId,
            @Valid @RequestBody CustomerService.EndPriceRequest request,
            @AuthenticationPrincipal AppUserDetails principal) {
        return ApiResponse.ok("Đã kết thúc mức giá", customerService.endAgreedPrice(id, priceId, request.endDate(), principal.getId()));
    }
}
