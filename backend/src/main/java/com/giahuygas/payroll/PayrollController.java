package com.giahuygas.payroll;

import com.giahuygas.common.ApiResponse;
import com.giahuygas.security.AppUserDetails;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/payroll")
public class PayrollController {

    private final PayrollService payrollService;

    public PayrollController(PayrollService payrollService) {
        this.payrollService = payrollService;
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    public ApiResponse<PayrollService.MonthlyPayrollResponse> getMonthly(
            @RequestParam(required = false) String month) {
        return ApiResponse.ok(payrollService.getMonthlyPayroll(month));
    }

    @GetMapping("/today-leaves")
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    public ApiResponse<List<PayrollService.LeaveSlotDto>> getTodayLeaves() {
        return ApiResponse.ok(payrollService.getTodayLeaves());
    }

    @PostMapping("/initialize")
    @PreAuthorize("hasRole('ADMIN')")
    public ApiResponse<Map<String, Integer>> initializeMonth(
            @RequestParam String month,
            @AuthenticationPrincipal AppUserDetails actor) {
        return ApiResponse.ok(Map.of("created", payrollService.initializeMonthPayroll(month, actor.getId())));
    }

    @PostMapping("/approve-all")
    @PreAuthorize("hasRole('ADMIN')")
    public ApiResponse<Map<String, Integer>> approveAll(
            @RequestParam String month,
            @AuthenticationPrincipal AppUserDetails actor) {
        return ApiResponse.ok(Map.of("approved", payrollService.approveAllMonth(month, actor.getId())));
    }

    @PostMapping("/attendance")
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    public ApiResponse<PayrollService.AttendanceEntryDto> upsertAttendance(
            @RequestBody PayrollService.UpsertAttendanceRequest req,
            @AuthenticationPrincipal AppUserDetails actor) {
        return ApiResponse.ok(payrollService.upsertAttendance(req, actor.getId()));
    }

    @DeleteMapping("/attendance")
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    public ApiResponse<Map<String, Boolean>> deleteAttendance(
            @RequestParam UUID deliveryPersonId,
            @RequestParam String workDate,
            @AuthenticationPrincipal AppUserDetails actor) {
        payrollService.deleteAttendance(deliveryPersonId, workDate, actor.getId());
        return ApiResponse.ok(Map.of("ok", true));
    }

    @PostMapping("/attendance/batch")
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    public ApiResponse<Map<String, Integer>> batchAttendance(
            @RequestBody PayrollService.BatchAttendanceRequest req,
            @AuthenticationPrincipal AppUserDetails actor) {
        return ApiResponse.ok(Map.of("saved", payrollService.batchSaveAttendance(req, actor.getId())));
    }

    @PostMapping("/attendance/mark-all-full")
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    public ApiResponse<Map<String, Integer>> markAllFull(
            @RequestParam(required = false) String date,
            @AuthenticationPrincipal AppUserDetails actor) {
        int count = payrollService.markAllFullForDate(date, actor.getId());
        return ApiResponse.ok(Map.of("inserted", count));
    }

    @PostMapping("/adjustments")
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    public ApiResponse<PayrollService.AdjustmentDto> createAdjustment(
            @RequestBody PayrollService.CreateAdjustmentRequest req,
            @AuthenticationPrincipal AppUserDetails actor) {
        boolean isAdmin = actor.getAuthorities().stream().anyMatch(a -> "ROLE_ADMIN".equals(a.getAuthority()));
        return ApiResponse.ok(payrollService.createAdjustment(req, actor.getId(), isAdmin));
    }

    @PostMapping("/adjustments/{id}/review")
    @PreAuthorize("hasRole('ADMIN')")
    public ApiResponse<Map<String, Boolean>> reviewAdjustment(
            @PathVariable UUID id,
            @RequestBody PayrollService.ReviewAdjustmentRequest req,
            @AuthenticationPrincipal AppUserDetails actor) {
        payrollService.reviewAdjustment(id, req.approve(), actor.getId());
        return ApiResponse.ok(Map.of("ok", true));
    }

    @PostMapping("/advances")
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    public ApiResponse<PayrollService.AdvanceDto> createAdvance(
            @RequestBody PayrollService.CreateAdvanceRequest req,
            @AuthenticationPrincipal AppUserDetails actor) {
        return ApiResponse.ok(payrollService.createAdvance(req, actor.getId()));
    }

    @PostMapping("/shortages")
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    public ApiResponse<PayrollService.ShortageDto> createShortage(
            @RequestBody PayrollService.CreateShortageRequest req,
            @AuthenticationPrincipal AppUserDetails actor) {
        return ApiResponse.ok(payrollService.createShortage(req, actor.getId()));
    }

    @PostMapping("/shortages/{id}/repay")
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    public ApiResponse<Map<String, Boolean>> repayShortage(
            @PathVariable UUID id,
            @RequestBody PayrollService.RepayShortageRequest req,
            @AuthenticationPrincipal AppUserDetails actor) {
        payrollService.repayShortage(id, req.amount(), actor.getId());
        return ApiResponse.ok(Map.of("ok", true));
    }

    @PutMapping("/staff/{deliveryPersonId}")
    @PreAuthorize("hasRole('ADMIN')")
    public ApiResponse<Map<String, Boolean>> updateStaffSalary(
            @PathVariable UUID deliveryPersonId,
            @RequestBody PayrollService.UpdateStaffSalaryRequest req,
            @AuthenticationPrincipal AppUserDetails actor) {
        payrollService.updateStaffSalary(deliveryPersonId, req, actor.getId());
        return ApiResponse.ok(Map.of("ok", true));
    }

    @PutMapping("/settings")
    @PreAuthorize("hasRole('ADMIN')")
    public ApiResponse<PayrollService.BonusSettingsDto> updateSettings(
            @RequestBody PayrollService.BonusSettingsDto req,
            @AuthenticationPrincipal AppUserDetails actor) {
        return ApiResponse.ok(payrollService.updateBonusSettings(req, actor.getId()));
    }

    @PostMapping("/staff/{deliveryPersonId}/finalize")
    @PreAuthorize("hasRole('ADMIN')")
    public ApiResponse<Map<String, Boolean>> finalizeStaffMonth(
            @PathVariable UUID deliveryPersonId,
            @RequestParam String month,
            @AuthenticationPrincipal AppUserDetails actor) {
        payrollService.finalizeStaffMonth(deliveryPersonId, month, actor.getId());
        return ApiResponse.ok(Map.of("ok", true));
    }
}
