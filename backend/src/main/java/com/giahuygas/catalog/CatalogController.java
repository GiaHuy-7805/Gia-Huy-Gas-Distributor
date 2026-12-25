package com.giahuygas.catalog;

import com.giahuygas.common.ApiResponse;
import com.giahuygas.common.PageResponse;
import com.giahuygas.security.AppUserDetails;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1")
@Tag(name = "Catalog & Products", description = "Kho, loại hàng, thương hiệu, sản phẩm và bảng giá theo ngày hiệu lực")
public class CatalogController {

    private final CatalogService catalogService;

    public CatalogController(CatalogService catalogService) {
        this.catalogService = catalogService;
    }

    @GetMapping("/warehouses")
    @PreAuthorize("hasAuthority('CATALOG_READ')")
    @Operation(summary = "Danh sách 3 kho cố định (Kho Gas, Kho Gạo, Kho Nước)")
    public ApiResponse<List<CatalogService.WarehouseDto>> listWarehouses() {
        return ApiResponse.ok(catalogService.listWarehouses());
    }

    @GetMapping("/categories")
    @PreAuthorize("hasAuthority('CATALOG_READ')")
    @Operation(summary = "Danh sách loại hàng")
    public ApiResponse<PageResponse<CatalogService.CategoryDto>> listCategories(
            @RequestParam(required = false) String search,
            @RequestParam(required = false) String status,
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "20") int pageSize) {
        return ApiResponse.ok(catalogService.listCategories(search, status, page, pageSize));
    }

    @PostMapping("/categories")
    @PreAuthorize("hasAuthority('CATEGORY_WRITE')")
    @Operation(summary = "Tạo loại hàng mới và gán kho cố định (chỉ ADMIN)")
    public ApiResponse<CatalogService.CategoryDto> createCategory(
            @Valid @RequestBody CatalogService.CategoryRequest request,
            @AuthenticationPrincipal AppUserDetails principal) {
        return ApiResponse.ok("Đã tạo loại hàng", catalogService.createCategory(request, principal.getId()));
    }

    @PutMapping("/categories/{id}")
    @PreAuthorize("hasAuthority('CATEGORY_WRITE')")
    @Operation(summary = "Cập nhật loại hàng (chỉ ADMIN)")
    public ApiResponse<CatalogService.CategoryDto> updateCategory(
            @PathVariable UUID id,
            @Valid @RequestBody CatalogService.CategoryRequest request,
            @AuthenticationPrincipal AppUserDetails principal) {
        return ApiResponse.ok("Đã cập nhật loại hàng", catalogService.updateCategory(id, request, principal.getId()));
    }

    @DeleteMapping("/categories/{id}")
    @PreAuthorize("hasAuthority('CATEGORY_WRITE')")
    @Operation(summary = "Xóa loại hàng chưa có sản phẩm sử dụng (chỉ ADMIN)")
    public ApiResponse<Void> deleteCategory(@PathVariable UUID id, @AuthenticationPrincipal AppUserDetails principal) {
        catalogService.deleteCategory(id, principal.getId());
        return ApiResponse.ok("Đã xóa loại hàng", null);
    }

    @GetMapping("/brands")
    @PreAuthorize("hasAuthority('CATALOG_READ')")
    @Operation(summary = "Danh sách thương hiệu")
    public ApiResponse<PageResponse<CatalogService.BrandDto>> listBrands(
            @RequestParam(required = false) String search,
            @RequestParam(required = false) String status,
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "20") int pageSize) {
        return ApiResponse.ok(catalogService.listBrands(search, status, page, pageSize));
    }

    @PostMapping("/brands")
    @PreAuthorize("hasAuthority('BRAND_WRITE')")
    @Operation(summary = "Tạo thương hiệu")
    public ApiResponse<CatalogService.BrandDto> createBrand(
            @Valid @RequestBody CatalogService.BrandRequest request,
            @AuthenticationPrincipal AppUserDetails principal) {
        return ApiResponse.ok("Đã tạo thương hiệu", catalogService.createBrand(request, principal.getId()));
    }

    @PutMapping("/brands/{id}")
    @PreAuthorize("hasAuthority('BRAND_WRITE')")
    @Operation(summary = "Sửa thương hiệu")
    public ApiResponse<CatalogService.BrandDto> updateBrand(
            @PathVariable UUID id,
            @Valid @RequestBody CatalogService.BrandRequest request,
            @AuthenticationPrincipal AppUserDetails principal) {
        return ApiResponse.ok("Đã cập nhật thương hiệu", catalogService.updateBrand(id, request, principal.getId()));
    }

    @DeleteMapping("/brands/{id}")
    @PreAuthorize("hasAuthority('BRAND_DELETE')")
    @Operation(summary = "Xóa thương hiệu chưa sử dụng (chỉ ADMIN)")
    public ApiResponse<Void> deleteBrand(@PathVariable UUID id, @AuthenticationPrincipal AppUserDetails principal) {
        catalogService.deleteBrand(id, principal.getId());
        return ApiResponse.ok("Đã xóa thương hiệu", null);
    }

    @GetMapping("/products")
    @PreAuthorize("hasAuthority('CATALOG_READ')")
    @Operation(summary = "Danh sách sản phẩm kèm tồn kho và giá hiện hành")
    public ApiResponse<PageResponse<CatalogService.ProductSummaryDto>> listProducts(
            @RequestParam(required = false) String search,
            @RequestParam(required = false) UUID categoryId,
            @RequestParam(required = false) UUID brandId,
            @RequestParam(required = false) Boolean hasShell,
            @RequestParam(required = false) String status,
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "20") int pageSize) {
        return ApiResponse.ok(catalogService.listProducts(search, categoryId, brandId, hasShell, status, page, pageSize));
    }

    @GetMapping("/products/{id}")
    @PreAuthorize("hasAuthority('CATALOG_READ')")
    @Operation(summary = "Chi tiết sản phẩm và lịch sử giá")
    public ApiResponse<CatalogService.ProductDetailDto> getProduct(@PathVariable UUID id) {
        return ApiResponse.ok(catalogService.getProduct(id));
    }

    @PostMapping("/products")
    @PreAuthorize("hasAuthority('PRODUCT_WRITE')")
    @Operation(summary = "Tạo sản phẩm mới")
    public ApiResponse<CatalogService.ProductDetailDto> createProduct(
            @Valid @RequestBody CatalogService.CreateProductRequest request,
            @AuthenticationPrincipal AppUserDetails principal) {
        return ApiResponse.ok("Đã tạo sản phẩm", catalogService.createProduct(request, principal.getId()));
    }

    @PutMapping("/products/{id}")
    @PreAuthorize("hasAuthority('PRODUCT_WRITE')")
    @Operation(summary = "Cập nhật thông tin sản phẩm")
    public ApiResponse<CatalogService.ProductDetailDto> updateProduct(
            @PathVariable UUID id,
            @Valid @RequestBody CatalogService.UpdateProductRequest request,
            @AuthenticationPrincipal AppUserDetails principal) {
        return ApiResponse.ok("Đã cập nhật sản phẩm", catalogService.updateProduct(id, request, principal.getId()));
    }

    @PatchMapping("/products/{id}/status")
    @PreAuthorize("hasAuthority('PRODUCT_WRITE')")
    @Operation(summary = "Đổi trạng thái kinh doanh sản phẩm")
    public ApiResponse<CatalogService.ProductDetailDto> setProductStatus(
            @PathVariable UUID id,
            @Valid @RequestBody CatalogService.ProductStatusRequest request,
            @AuthenticationPrincipal AppUserDetails principal) {
        return ApiResponse.ok("Đã cập nhật trạng thái sản phẩm", catalogService.setProductStatus(id, request.status(), principal.getId()));
    }

    @GetMapping("/products/{id}/prices")
    @PreAuthorize("hasAuthority('PRICE_READ')")
    @Operation(summary = "Lịch sử giá mặc định của sản phẩm")
    public ApiResponse<List<CatalogService.PriceEntryDto>> listPrices(@PathVariable UUID id) {
        return ApiResponse.ok(catalogService.listPrices(id));
    }

    @PostMapping("/products/{id}/prices")
    @PreAuthorize("hasAuthority('PRICE_WRITE')")
    @Operation(summary = "Đặt mức giá mới theo ngày hiệu lực (chỉ ADMIN)")
    public ApiResponse<CatalogService.ProductDetailDto> schedulePrice(
            @PathVariable UUID id,
            @Valid @RequestBody CatalogService.SchedulePriceRequest request,
            @AuthenticationPrincipal AppUserDetails principal) {
        return ApiResponse.ok("Đã đặt giá mới", catalogService.schedulePrice(id, request, principal.getId()));
    }

    @DeleteMapping("/products/{id}")
    @PreAuthorize("hasAuthority('PRODUCT_DELETE')")
    @Operation(summary = "Xóa sản phẩm chưa phát sinh giao dịch (chỉ ADMIN)")
    public ApiResponse<Void> deleteProduct(@PathVariable UUID id, @AuthenticationPrincipal AppUserDetails principal) {
        catalogService.deleteProduct(id, principal.getId());
        return ApiResponse.ok("Đã xóa sản phẩm", null);
    }
}
