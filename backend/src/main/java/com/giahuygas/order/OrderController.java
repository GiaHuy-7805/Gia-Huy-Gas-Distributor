package com.giahuygas.order;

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
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1")
@Tag(name = "Orders & Shells", description = "Đơn hàng (nháp, sửa, hủy, xác nhận 1 bước) và thu hồi vỏ mượn")
public class OrderController {

    private final OrderService orderService;

    public OrderController(OrderService orderService) {
        this.orderService = orderService;
    }

    @GetMapping("/orders")
    @PreAuthorize("hasAuthority('ORDER_READ')")
    @Operation(summary = "Danh sách đơn hàng (đơn đã hủy chỉ ADMIN thấy khi lọc)")
    public ApiResponse<PageResponse<OrderService.OrderSummaryDto>> list(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) String status,
            @RequestParam(required = false) String paymentStatus,
            @RequestParam(required = false) String shellStatus,
            @RequestParam(required = false) UUID sellerId,
            @RequestParam(required = false) UUID shipperId,
            @RequestParam(required = false) LocalDate dateFrom,
            @RequestParam(required = false) LocalDate dateTo,
            @RequestParam(required = false) String sortBy,
            @RequestParam(required = false) String sortDir,
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "20") int pageSize,
            @AuthenticationPrincipal AppUserDetails principal) {
        boolean isAdmin = principal.getRoles().contains("ADMIN");
        return ApiResponse.ok(orderService.list(q, status, paymentStatus, shellStatus, sellerId, shipperId,
                dateFrom, dateTo, sortBy, sortDir, isAdmin, page, pageSize));
    }

    @GetMapping("/orders/{id}")
    @PreAuthorize("hasAuthority('ORDER_READ')")
    @Operation(summary = "Chi tiết đơn hàng")
    public ApiResponse<OrderService.OrderDetailDto> get(
            @PathVariable UUID id,
            @AuthenticationPrincipal AppUserDetails principal) {
        boolean isAdmin = principal.getRoles().contains("ADMIN");
        return ApiResponse.ok(orderService.get(id, isAdmin));
    }

    @PostMapping("/orders")
    @PreAuthorize("hasAuthority('ORDER_WRITE')")
    @Operation(summary = "Tạo đơn nháp (DRAFT) và cấp hóa đơn tạm tính YYYYMMDD-001")
    public ApiResponse<OrderService.OrderDetailDto> createDraft(
            @Valid @RequestBody OrderService.CreateDraftOrderRequest request,
            @AuthenticationPrincipal AppUserDetails principal) {
        return ApiResponse.ok("Đã tạo đơn nháp", orderService.createDraft(request, principal.getId()));
    }

    @PutMapping("/orders/{id}")
    @PreAuthorize("hasAuthority('ORDER_WRITE')")
    @Operation(summary = "Sửa đơn nháp và thêm revision hóa đơn tạm tính")
    public ApiResponse<OrderService.OrderDetailDto> updateDraft(
            @PathVariable UUID id,
            @Valid @RequestBody OrderService.CreateDraftOrderRequest request,
            @AuthenticationPrincipal AppUserDetails principal) {
        return ApiResponse.ok("Đã lưu đơn nháp", orderService.updateDraft(id, request, principal.getId()));
    }

    @PostMapping("/orders/{id}/cancel")
    @PreAuthorize("hasAuthority('ORDER_CANCEL')")
    @Operation(summary = "Hủy đơn nháp (đơn COMPLETED không hủy được)")
    public ApiResponse<OrderService.OrderDetailDto> cancelDraft(
            @PathVariable UUID id,
            @RequestBody(required = false) OrderService.CancelOrderRequest request,
            @AuthenticationPrincipal AppUserDetails principal) {
        return ApiResponse.ok("Đã hủy đơn nháp", orderService.cancelDraft(id, request, principal.getId()));
    }

    @PostMapping("/orders/{id}/confirm")
    @PreAuthorize("hasAuthority('ORDER_WRITE') and hasAuthority('SHELL_WRITE') and hasAuthority('PAYMENT_WRITE')")
    @Operation(summary = "Xác nhận đơn 1 bước: tồn kho, vỏ, tiền mặt, công nợ và phát hành hóa đơn chính thức")
    public ApiResponse<OrderService.ConfirmOrderResponse> confirm(
            @PathVariable UUID id,
            @Valid @RequestBody OrderService.ConfirmOrderRequest request,
            @AuthenticationPrincipal AppUserDetails principal) {
        return ApiResponse.ok("Đã xác nhận và hoàn thành đơn", orderService.confirmOrder(id, request, principal.getId()));
    }

    @PostMapping("/orders/{id}/assign-shipper")
    @PreAuthorize("hasAuthority('ORDER_WRITE')")
    @Operation(summary = "Gán hoặc bỏ gán người giao hàng cho đơn nháp")
    public ApiResponse<OrderService.OrderDetailDto> assignShipper(
            @PathVariable UUID id,
            @RequestBody(required = false) OrderService.AssignShipperRequest request,
            @AuthenticationPrincipal AppUserDetails principal) {
        return ApiResponse.ok("Đã cập nhật người giao", orderService.assignShipper(id, request == null ? null : request.shipperId(), principal.getId()));
    }

    @PostMapping("/orders/{id}/return-shells")
    @PreAuthorize("hasAuthority('SHELL_WRITE')")
    @Operation(summary = "Thu hồi vỏ mượn từ một đơn hàng")
    public ApiResponse<OrderService.OrderDetailDto> returnOrderShells(
            @PathVariable UUID id,
            @Valid @RequestBody OrderService.ReturnOrderShellRequest request,
            @AuthenticationPrincipal AppUserDetails principal) {
        return ApiResponse.ok("Đã thu hồi vỏ mượn", orderService.returnShellsForOrder(id, request.quantity(), principal.getId()));
    }

    @PostMapping("/customers/{customerId}/return-shells")
    @PreAuthorize("hasAuthority('SHELL_WRITE')")
    @Operation(summary = "Thu hồi vỏ bình khách đang mượn")
    public ApiResponse<Void> returnShells(
            @PathVariable UUID customerId,
            @Valid @RequestBody OrderService.ReturnShellRequest request,
            @AuthenticationPrincipal AppUserDetails principal) {
        orderService.returnBorrowedShells(customerId, request, principal.getId());
        return ApiResponse.ok("Đã thu hồi vỏ", null);
    }
}
