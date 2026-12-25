package com.giahuygas.payment;

import com.giahuygas.common.ApiResponse;
import com.giahuygas.common.PageResponse;
import com.giahuygas.security.AppUserDetails;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@RestController
@RequestMapping("/api/v1")
@Tag(name = "Debts & Payments", description = "Công nợ phải thu, thu nợ phân bổ và hiệu chỉnh xác nhận tiền")
public class DebtController {

    private final DebtService debtService;

    public DebtController(DebtService debtService) {
        this.debtService = debtService;
    }

    @GetMapping("/debts")
    @PreAuthorize("hasAuthority('PAYMENT_READ')")
    @Operation(summary = "Danh sách khoản phải thu / công nợ")
    public ApiResponse<PageResponse<DebtService.ReceivableDto>> list(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) String group,
            @RequestParam(required = false) String status,
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "20") int pageSize) {
        return ApiResponse.ok(debtService.list(q, group, status, page, pageSize));
    }

    @GetMapping("/debts/summary")
    @PreAuthorize("hasAuthority('PAYMENT_READ')")
    @Operation(summary = "Tổng hợp công nợ đang mở, đến hạn, quá hạn và tiền đã thu trong khoảng ngày")
    public ApiResponse<DebtService.DebtSummaryDto> summary(
            @RequestParam(required = false) String group,
            @RequestParam(required = false) java.time.LocalDate collectedFrom,
            @RequestParam(required = false) java.time.LocalDate collectedTo) {
        return ApiResponse.ok(debtService.summary(group, collectedFrom, collectedTo));
    }

    @GetMapping("/debts/{id}")
    @PreAuthorize("hasAuthority('PAYMENT_READ')")
    @Operation(summary = "Chi tiết khoản phải thu kèm lịch sử thanh toán phân bổ")
    public ApiResponse<DebtService.ReceivableDetailDto> get(@PathVariable UUID id) {
        return ApiResponse.ok(debtService.getDetail(id));
    }

    @PostMapping("/debts/{id}/payments")
    @PreAuthorize("hasAuthority('PAYMENT_WRITE')")
    @Operation(summary = "Ghi nhận thu nợ tiền mặt và tự động cập nhật chuỗi thanh toán đúng hạn")
    public ApiResponse<DebtService.ReceivableDto> recordPayment(
            @PathVariable UUID id,
            @Valid @RequestBody DebtService.RecordPaymentRequest request,
            @AuthenticationPrincipal AppUserDetails principal) {
        return ApiResponse.ok("Đã ghi nhận thanh toán", debtService.recordPayment(id, request, principal.getId()));
    }

    @PostMapping("/orders/{orderId}/payment-confirmations")
    @PreAuthorize("hasAuthority('PAYMENT_WRITE')")
    @Operation(summary = "Hiệu chỉnh xác nhận tiền (giữ lịch sử cũ, bắt buộc ghi lý do)")
    public ApiResponse<Void> correctPaymentConfirmation(
            @PathVariable UUID orderId,
            @Valid @RequestBody DebtService.CorrectPaymentRequest request,
            @AuthenticationPrincipal AppUserDetails principal) {
        debtService.correctPaymentConfirmation(orderId, request, principal.getId());
        return ApiResponse.ok("Đã ghi nhận hiệu chỉnh xác nhận tiền", null);
    }
}
