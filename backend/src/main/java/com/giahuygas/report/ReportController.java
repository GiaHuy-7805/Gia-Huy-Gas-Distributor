package com.giahuygas.report;

import com.giahuygas.common.ApiResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;

@RestController
@RequestMapping("/api/v1")
@Tag(name = "Dashboard & Reports", description = "Tổng quan vận hành, báo cáo doanh thu, đối soát tiền mặt, tồn kho và công nợ")
public class ReportController {

    private final ReportService reportService;

    public ReportController(ReportService reportService) {
        this.reportService = reportService;
    }

    @GetMapping("/dashboard")
    @PreAuthorize("hasAuthority('REPORT_READ')")
    @Operation(summary = "Chỉ số tổng quan trang chủ (đầy đủ chuỗi doanh thu, tồn thấp, nợ đến hạn, mượn vỏ, đơn gần đây)")
    public ApiResponse<ReportService.ManagementDashboardDto> dashboard() {
        return ApiResponse.ok(reportService.getDashboard());
    }

    @GetMapping("/reports/revenue")
    @PreAuthorize("hasAuthority('REPORT_READ')")
    @Operation(summary = "Báo cáo doanh thu (chỉ tiền hàng) kèm so sánh kỳ trước và đối soát tiền mặt")
    public ApiResponse<ReportService.RevenueReportDto> revenue(
            @RequestParam(required = false) LocalDate from,
            @RequestParam(required = false) LocalDate to,
            @RequestParam(defaultValue = "DAY") String granularity,
            @RequestParam(defaultValue = "ALL") String group) {
        return ApiResponse.ok(reportService.revenueReport(from, to, granularity, group));
    }

    @GetMapping("/reports/inventory")
    @PreAuthorize("hasAuthority('REPORT_READ')")
    @Operation(summary = "Báo cáo tồn kho và mặt hàng dưới mức tối thiểu")
    public ApiResponse<ReportService.InventoryReportDto> inventory() {
        return ApiResponse.ok(reportService.inventoryReport());
    }

    @GetMapping("/reports/debts")
    @PreAuthorize("hasAuthority('REPORT_READ')")
    @Operation(summary = "Báo cáo công nợ tại thời điểm hiện tại theo nhóm khách")
    public ApiResponse<ReportService.DebtReportDto> debts(
            @RequestParam(defaultValue = "ALL") String group) {
        return ApiResponse.ok(reportService.debtReport(group));
    }

    @GetMapping("/reports/shipper-settlement")
    @PreAuthorize("hasAuthority('REPORT_READ')")
    @Operation(summary = "Bảng chốt giao nhận cuối ngày theo từng người giao (tiền mặt & vỏ 12kg/45kg)")
    public ApiResponse<ReportService.ShipperSettlementReportDto> shipperSettlement(
            @RequestParam(required = false) LocalDate date) {
        return ApiResponse.ok(reportService.shipperSettlement(date));
    }

    @GetMapping("/reports/refill-reminders")
    @PreAuthorize("hasAuthority('REPORT_READ')")
    @Operation(summary = "Danh sách khách hàng đến chu kỳ sắp hết gas cần gọi chăm sóc")
    public ApiResponse<ReportService.RefillReminderReportDto> refillReminders() {
        return ApiResponse.ok(reportService.refillReminders());
    }

    @GetMapping("/reports/shipper-performance")
    @PreAuthorize("hasAuthority('REPORT_READ')")
    @Operation(summary = "Báo cáo tổng tiền đơn và năng suất theo từng nhân viên giao hàng (so sánh thưởng cuối năm)")
    public ApiResponse<ReportService.ShipperPerformanceReportDto> shipperPerformance(
            @RequestParam(required = false) LocalDate from,
            @RequestParam(required = false) LocalDate to) {
        return ApiResponse.ok(reportService.shipperPerformance(from, to));
    }
}
