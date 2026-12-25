package com.giahuygas.order;

import com.giahuygas.common.ApiResponse;
import com.giahuygas.common.PageResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1")
@Tag(name = "Invoices", description = "Hóa đơn chính thức và hóa đơn tạm tính")
public class InvoiceController {

    private final InvoiceService invoiceService;

    public InvoiceController(InvoiceService invoiceService) {
        this.invoiceService = invoiceService;
    }

    @GetMapping("/invoices")
    @PreAuthorize("hasAuthority('ORDER_READ')")
    @Operation(summary = "Danh sách hóa đơn chính thức")
    public ApiResponse<PageResponse<InvoiceService.InvoiceSummaryDto>> list(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) LocalDate dateFrom,
            @RequestParam(required = false) LocalDate dateTo,
            @RequestParam(required = false) UUID sellerId,
            @RequestParam(required = false) String sortBy,
            @RequestParam(required = false) String sortDir,
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "20") int pageSize) {
        return ApiResponse.ok(invoiceService.list(q, dateFrom, dateTo, sellerId, sortBy, sortDir, page, pageSize));
    }

    @GetMapping("/invoices/{id}")
    @PreAuthorize("hasAuthority('ORDER_READ')")
    @Operation(summary = "Chi tiết hóa đơn chính thức")
    public ApiResponse<InvoiceService.InvoiceDetailDto> get(@PathVariable UUID id) {
        return ApiResponse.ok(invoiceService.getOfficial(id));
    }

    @GetMapping("/orders/{orderId}/provisional-invoice")
    @PreAuthorize("hasAuthority('ORDER_READ')")
    @Operation(summary = "Hóa đơn tạm tính của đơn nháp")
    public ApiResponse<InvoiceService.ProvisionalInvoiceDto> getProvisional(@PathVariable UUID orderId) {
        return ApiResponse.ok(invoiceService.getProvisionalForOrder(orderId));
    }
}
