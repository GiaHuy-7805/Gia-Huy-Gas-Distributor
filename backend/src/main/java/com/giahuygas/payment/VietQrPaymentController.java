package com.giahuygas.payment;

import com.giahuygas.common.ApiResponse;
import com.giahuygas.security.AppUserDetails;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

@RestController
@RequestMapping("/api/v1/payments/vietqr")
public class VietQrPaymentController {

    private final VietQrPaymentService vietQrPaymentService;

    public VietQrPaymentController(VietQrPaymentService vietQrPaymentService) {
        this.vietQrPaymentService = vietQrPaymentService;
    }

    @GetMapping("/settings")
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    public ApiResponse<VietQrPaymentService.VietQrSettingsDto> getSettings() {
        return ApiResponse.ok(vietQrPaymentService.getSettings());
    }

    @PutMapping("/settings")
    @PreAuthorize("hasRole('ADMIN')")
    public ApiResponse<VietQrPaymentService.VietQrSettingsDto> updateSettings(
            @RequestBody VietQrPaymentService.VietQrSettingsDto req,
            @AuthenticationPrincipal AppUserDetails actor) {
        return ApiResponse.ok(vietQrPaymentService.updateSettings(req, actor.getId()));
    }

    @GetMapping("/orders/{orderId}")
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    public ApiResponse<VietQrPaymentService.OrderVietQrDto> getOrderQr(@PathVariable UUID orderId) {
        return ApiResponse.ok(vietQrPaymentService.getOrderQr(orderId));
    }

    @PostMapping("/orders/{orderId}/simulate")
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    public ApiResponse<VietQrPaymentService.WebhookResultDto> simulatePayment(
            @PathVariable UUID orderId,
            @RequestBody(required = false) VietQrPaymentService.SimulateRequest req,
            @AuthenticationPrincipal AppUserDetails actor) {
        return ApiResponse.ok(vietQrPaymentService.simulatePayment(orderId, req == null ? null : req.amount(), actor.getId()));
    }

    /** Endpoint Webhook chuẩn SePay/Casso nhận thông báo chuyển khoản tự động từ ngân hàng. */
    @PostMapping("/webhook")
    public ApiResponse<VietQrPaymentService.WebhookResultDto> handleWebhook(
            @RequestHeader(value = "Authorization", required = false) String authHeader,
            @RequestHeader(value = "X-Api-Key", required = false) String apiKeyHeader,
            @RequestBody VietQrPaymentService.VietQrWebhookPayload payload) {
        String key = apiKeyHeader != null && !apiKeyHeader.isBlank() ? apiKeyHeader : authHeader;
        return ApiResponse.ok(vietQrPaymentService.handleExternalWebhook(key, payload));
    }
}
