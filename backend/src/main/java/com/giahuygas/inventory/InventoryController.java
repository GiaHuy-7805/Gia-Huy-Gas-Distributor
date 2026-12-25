package com.giahuygas.inventory;

import com.giahuygas.common.ApiResponse;
import com.giahuygas.common.PageResponse;
import com.giahuygas.security.AppUserDetails;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/inventory")
@Tag(name = "Inventory", description = "Quản lý tồn kho bình đầy/hàng hóa, vỏ rỗng và sổ phát sinh kho")
public class InventoryController {

    private final InventoryService inventoryService;

    public InventoryController(InventoryService inventoryService) {
        this.inventoryService = inventoryService;
    }

    @GetMapping
    @PreAuthorize("hasAuthority('INVENTORY_READ')")
    @Operation(summary = "Xem tổng quan tồn kho bình đầy và vỏ rỗng")
    public ApiResponse<InventoryService.InventoryOverviewDto> overview() {
        return ApiResponse.ok(inventoryService.getOverview());
    }

    @PostMapping("/receive")
    @PreAuthorize("hasAuthority('INVENTORY_WRITE')")
    @Operation(summary = "Nhập kho bình đầy / hàng hóa")
    public ApiResponse<List<InventoryService.StockMovementDto>> receive(
            @Valid @RequestBody InventoryService.ReceiveStockRequest request,
            @AuthenticationPrincipal AppUserDetails principal) {
        return ApiResponse.ok("Đã ghi nhận nhập kho", inventoryService.receiveStock(request, principal.getId()));
    }

    @PostMapping("/adjust")
    @PreAuthorize("hasAuthority('INVENTORY_WRITE')")
    @Operation(summary = "Điều chỉnh tồn kho (bắt buộc lý do, không được âm)")
    public ApiResponse<InventoryService.StockMovementDto> adjust(
            @Valid @RequestBody InventoryService.AdjustStockRequest request,
            @AuthenticationPrincipal AppUserDetails principal) {
        return ApiResponse.ok("Đã điều chỉnh tồn kho", inventoryService.adjustStock(request, principal.getId()));
    }

    @GetMapping("/movements")
    @PreAuthorize("hasAuthority('INVENTORY_READ')")
    @Operation(summary = "Lịch sử phát sinh xuất/nhập/điều chỉnh kho")
    public ApiResponse<PageResponse<InventoryService.StockMovementRowDto>> movements(
            @RequestParam(required = false) UUID productId,
            @RequestParam(required = false) String type,
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "20") int pageSize) {
        return ApiResponse.ok(inventoryService.listMovements(productId, type, page, pageSize));
    }
}
