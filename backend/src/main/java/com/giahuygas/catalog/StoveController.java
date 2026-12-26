package com.giahuygas.catalog;

import com.giahuygas.common.ApiResponse;
import com.giahuygas.security.AppUserDetails;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@RestController
@RequestMapping("/api/v1/stoves")
@Tag(name = "Stoves & Spare Parts", description = "Danh mục bếp gas, linh kiện riêng/dùng chung và ánh xạ tương thích")
public class StoveController {

    private final StoveService stoveService;

    public StoveController(StoveService stoveService) {
        this.stoveService = stoveService;
    }

    @GetMapping
    @PreAuthorize("hasAuthority('CATALOG_READ')")
    @Operation(summary = "Danh sách bếp gas cùng linh kiện riêng & linh kiện dùng chung bán lẻ")
    public ApiResponse<StoveService.StoveCatalogDto> getCatalog() {
        return ApiResponse.ok(stoveService.getCatalog());
    }

    @PostMapping("/compatibilities")
    @PreAuthorize("hasAuthority('PRODUCT_WRITE')")
    @Operation(summary = "Gắn linh kiện tương thích với một dòng bếp hoặc đặt dùng chung")
    public ApiResponse<StoveService.StoveCatalogDto> linkCompatibility(
            @Valid @RequestBody StoveService.CompatibilityRequest request,
            @AuthenticationPrincipal AppUserDetails principal) {
        return ApiResponse.ok("Đã cập nhật linh kiện tương thích", stoveService.linkCompatibility(request, principal.getId()));
    }

    @DeleteMapping("/compatibilities")
    @PreAuthorize("hasAuthority('PRODUCT_WRITE')")
    @Operation(summary = "Gỡ liên kết linh kiện khỏi dòng bếp hoặc bỏ cờ dùng chung")
    public ApiResponse<StoveService.StoveCatalogDto> unlinkCompatibility(
            @RequestParam UUID partProductId,
            @RequestParam(required = false) UUID stoveProductId,
            @RequestParam(defaultValue = "false") boolean universal,
            @AuthenticationPrincipal AppUserDetails principal) {
        return ApiResponse.ok("Đã gỡ liên kết linh kiện", stoveService.unlinkCompatibility(partProductId, stoveProductId, universal, principal.getId()));
    }
}
