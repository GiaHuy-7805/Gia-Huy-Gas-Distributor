package com.giahuygas.setting;

import com.giahuygas.common.ApiResponse;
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

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1")
@Tag(name = "Settings & Delivery", description = "Thông tin cửa hàng, giá vỏ 8 ô, thông số hệ thống và danh bạ người giao hàng")
public class SettingController {

    private final SettingService settingService;

    public SettingController(SettingService settingService) {
        this.settingService = settingService;
    }

    @GetMapping("/settings/store-profile")
    @PreAuthorize("hasAuthority('STORE_PROFILE_READ')")
    @Operation(summary = "Xem thông tin cửa hàng")
    public ApiResponse<SettingService.StoreProfileDto> getStoreProfile() {
        return ApiResponse.ok(settingService.getStoreProfile());
    }

    @PutMapping("/settings/store-profile")
    @PreAuthorize("hasAuthority('STORE_PROFILE_WRITE')")
    @Operation(summary = "Cập nhật thông tin cửa hàng (chỉ ADMIN)")
    public ApiResponse<SettingService.StoreProfileDto> saveStoreProfile(
            @Valid @RequestBody SettingService.StoreProfileRequest request,
            @AuthenticationPrincipal AppUserDetails principal) {
        return ApiResponse.ok("Đã lưu thông tin cửa hàng", settingService.saveStoreProfile(request, principal.getId()));
    }

    @GetMapping("/settings/parameters")
    @PreAuthorize("hasAuthority('SETTING_READ')")
    @Operation(summary = "Xem thông số hệ thống (hạn mức chung, ngày nhắc nợ, tồn tối thiểu, giá vỏ 8 ô)")
    public ApiResponse<SettingService.SystemParametersDto> getParameters() {
        return ApiResponse.ok(settingService.getSystemParameters());
    }

    @PutMapping("/settings/parameters")
    @PreAuthorize("hasAuthority('SETTING_WRITE')")
    @Operation(summary = "Cập nhật thông số hệ thống và giá vỏ 8 ô (chỉ ADMIN)")
    public ApiResponse<SettingService.SystemParametersDto> saveParameters(
            @Valid @RequestBody SettingService.SystemParametersRequest request,
            @AuthenticationPrincipal AppUserDetails principal) {
        return ApiResponse.ok("Đã lưu thông số hệ thống", settingService.saveSystemParameters(request, principal.getId()));
    }

    @GetMapping("/settings/shell-prices")
    @PreAuthorize("hasAuthority('SHELL_PRICE_READ')")
    @Operation(summary = "Xem bảng giá vỏ 8 ô")
    public ApiResponse<SettingService.ShellPricingDto> getShellPrices() {
        return ApiResponse.ok(settingService.getShellPricing());
    }

    @PutMapping("/settings/shell-prices")
    @PreAuthorize("hasAuthority('SHELL_PRICE_WRITE')")
    @Operation(summary = "Cập nhật bảng giá vỏ 8 ô (chỉ ADMIN)")
    public ApiResponse<SettingService.ShellPricingDto> saveShellPrices(
            @Valid @RequestBody SettingService.ShellPricingDto request,
            @AuthenticationPrincipal AppUserDetails principal) {
        return ApiResponse.ok("Đã lưu giá vỏ", settingService.saveShellPricing(request, principal.getId()));
    }

    @GetMapping("/delivery-persons")
    @PreAuthorize("hasAuthority('DELIVERY_PERSON_READ')")
    @Operation(summary = "Danh bạ người giao hàng")
    public ApiResponse<List<SettingService.DeliveryPersonDto>> listDeliveryPersons(
            @RequestParam(defaultValue = "false") boolean activeOnly) {
        return ApiResponse.ok(settingService.listDeliveryPersons(activeOnly));
    }

    @PostMapping("/delivery-persons")
    @PreAuthorize("hasAuthority('DELIVERY_PERSON_WRITE')")
    @Operation(summary = "Thêm người giao hàng (chỉ ADMIN)")
    public ApiResponse<SettingService.DeliveryPersonDto> createDeliveryPerson(
            @Valid @RequestBody SettingService.DeliveryPersonRequest request,
            @AuthenticationPrincipal AppUserDetails principal) {
        return ApiResponse.ok("Đã thêm người giao hàng", settingService.createDeliveryPerson(request, principal.getId()));
    }

    @PutMapping("/delivery-persons/{id}")
    @PreAuthorize("hasAuthority('DELIVERY_PERSON_WRITE')")
    @Operation(summary = "Sửa thông tin người giao hàng (chỉ ADMIN)")
    public ApiResponse<SettingService.DeliveryPersonDto> updateDeliveryPerson(
            @PathVariable UUID id,
            @Valid @RequestBody SettingService.DeliveryPersonRequest request,
            @AuthenticationPrincipal AppUserDetails principal) {
        return ApiResponse.ok("Đã cập nhật người giao hàng", settingService.updateDeliveryPerson(id, request, principal.getId()));
    }

    @PatchMapping("/delivery-persons/{id}/status")
    @PreAuthorize("hasAuthority('DELIVERY_PERSON_WRITE')")
    @Operation(summary = "Đổi trạng thái làm việc người giao hàng (chỉ ADMIN)")
    public ApiResponse<SettingService.DeliveryPersonDto> setDeliveryPersonStatus(
            @PathVariable UUID id,
            @Valid @RequestBody SettingService.DeliveryPersonStatusRequest request,
            @AuthenticationPrincipal AppUserDetails principal) {
        return ApiResponse.ok("Đã cập nhật trạng thái", settingService.setDeliveryPersonStatus(id, request.status(), principal.getId()));
    }
}
