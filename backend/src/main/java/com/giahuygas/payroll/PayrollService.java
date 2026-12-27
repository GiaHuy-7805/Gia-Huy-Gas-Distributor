package com.giahuygas.payroll;

import com.giahuygas.audit.AuditService;
import com.giahuygas.common.BusinessException;
import com.giahuygas.common.ResourceNotFoundException;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.sql.Date;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.ZoneId;
import java.time.format.DateTimeParseException;
import java.util.*;

@Service
public class PayrollService {

    private static final ZoneId VN_ZONE = ZoneId.of("Asia/Ho_Chi_Minh");
    /** Đơn giá tăng ca mặc định = 50.000đ / giờ (hoặc ~1.5× lương giờ chuẩn). */
    private static final long OVERTIME_RATE_PER_HOUR = 50_000L;

    private final JdbcTemplate jdbc;
    private final AuditService auditService;

    public PayrollService(JdbcTemplate jdbc, AuditService auditService) {
        this.jdbc = jdbc;
        this.auditService = auditService;
    }

    /** Tổng hợp bảng lương tháng cho toàn bộ nhân viên giao hàng đang hoạt động (hoặc có dữ liệu trong tháng). */
    @Transactional
    public MonthlyPayrollResponse getMonthlyPayroll(String monthParam) {
        YearMonth ym = parseMonth(monthParam);
        String monthKey = ym.toString();
        LocalDate fromDate = ym.atDay(1);
        LocalDate toDate = ym.atEndOfMonth();

        ensureProfilesForAllDeliveryPersons();
        BonusSettingsDto settings = getBonusSettings();

        List<StaffBase> staffList = jdbc.query("""
                SELECT dp.id, dp.full_name, dp.phone, dp.is_active,
                       COALESCE(sp.base_salary, 7800000) AS base_salary,
                       COALESCE(sp.standard_work_days, 26) AS standard_work_days,
                       COALESCE(sp.fuel_allowance, 500000) AS fuel_allowance
                FROM delivery_persons dp
                LEFT JOIN staff_salary_profiles sp ON sp.delivery_person_id = dp.id
                WHERE dp.is_active = TRUE
                   OR EXISTS (SELECT 1 FROM staff_attendance sa WHERE sa.delivery_person_id = dp.id AND sa.work_date BETWEEN ? AND ?)
                   OR EXISTS (SELECT 1 FROM staff_salary_advances adv WHERE adv.delivery_person_id = dp.id AND adv.payroll_month = ?)
                   OR EXISTS (SELECT 1 FROM staff_cash_shortages sh WHERE sh.delivery_person_id = dp.id AND sh.payroll_month = ?)
                ORDER BY dp.is_active DESC, dp.full_name ASC
                """,
                (rs, rowNum) -> new StaffBase(
                        rs.getObject("id", UUID.class),
                        rs.getString("full_name"),
                        rs.getString("phone"),
                        rs.getBoolean("is_active"),
                        rs.getLong("base_salary"),
                        rs.getInt("standard_work_days"),
                        rs.getLong("fuel_allowance")),
                Date.valueOf(fromDate), Date.valueOf(toDate), monthKey, monthKey);

        Map<UUID, PerfMetrics> perfMap = new HashMap<>();
        jdbc.query("""
                SELECT da.delivery_person_id,
                       COUNT(DISTINCT o.id) AS completed_orders,
                       COALESCE(SUM(o.goods_amount), 0) AS revenue
                FROM delivery_assignments da
                JOIN orders o ON o.id = da.order_id
                WHERE da.unassigned_at IS NULL
                  AND o.order_status = 'COMPLETED'
                  AND (o.completed_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date BETWEEN ? AND ?
                GROUP BY da.delivery_person_id
                """,
                rs -> {
                    perfMap.put(
                            rs.getObject("delivery_person_id", UUID.class),
                            new PerfMetrics(rs.getInt("completed_orders"), rs.getLong("revenue")));
                },
                Date.valueOf(fromDate), Date.valueOf(toDate));

        Map<UUID, List<AttendanceEntryDto>> attendanceByStaff = new HashMap<>();
        jdbc.query("""
                SELECT id, delivery_person_id, work_date, status, COALESCE(overtime_hours, 0) AS overtime_hours, note
                FROM staff_attendance
                WHERE work_date BETWEEN ? AND ?
                ORDER BY work_date ASC
                """,
                rs -> {
                    UUID staffId = rs.getObject("delivery_person_id", UUID.class);
                    BigDecimal ot = rs.getBigDecimal("overtime_hours");
                    attendanceByStaff.computeIfAbsent(staffId, k -> new ArrayList<>())
                            .add(new AttendanceEntryDto(
                                    rs.getObject("id", UUID.class),
                                    staffId,
                                    rs.getDate("work_date").toLocalDate().toString(),
                                    rs.getString("status"),
                                    ot == null ? 0.0 : ot.doubleValue(),
                                    rs.getString("note")));
                },
                Date.valueOf(fromDate), Date.valueOf(toDate));

        Map<UUID, List<AdvanceDto>> advancesByStaff = new HashMap<>();
        jdbc.query("""
                SELECT id, delivery_person_id, payroll_month, advance_date, amount, note
                FROM staff_salary_advances
                WHERE payroll_month = ?
                ORDER BY advance_date DESC, created_at DESC
                """,
                rs -> {
                    UUID staffId = rs.getObject("delivery_person_id", UUID.class);
                    advancesByStaff.computeIfAbsent(staffId, k -> new ArrayList<>())
                            .add(new AdvanceDto(
                                    rs.getObject("id", UUID.class),
                                    staffId,
                                    rs.getString("payroll_month"),
                                    rs.getDate("advance_date").toLocalDate().toString(),
                                    rs.getLong("amount"),
                                    rs.getString("note")));
                },
                monthKey);

        Map<UUID, List<ShortageDto>> shortagesByStaff = new HashMap<>();
        jdbc.query("""
                SELECT id, delivery_person_id, incident_date, payroll_month, category,
                       amount, repaid_amount, resolution, monthly_deduction, status, note
                FROM staff_cash_shortages
                WHERE payroll_month = ? OR (status = 'OPEN' AND payroll_month <= ?)
                ORDER BY incident_date DESC, created_at DESC
                """,
                rs -> {
                    UUID staffId = rs.getObject("delivery_person_id", UUID.class);
                    shortagesByStaff.computeIfAbsent(staffId, k -> new ArrayList<>())
                            .add(new ShortageDto(
                                    rs.getObject("id", UUID.class),
                                    staffId,
                                    rs.getDate("incident_date").toLocalDate().toString(),
                                    rs.getString("payroll_month"),
                                    rs.getString("category"),
                                    rs.getLong("amount"),
                                    rs.getLong("repaid_amount"),
                                    rs.getString("resolution"),
                                    rs.getLong("monthly_deduction"),
                                    rs.getString("status"),
                                    rs.getString("note")));
                },
                monthKey, monthKey);

        // Đề xuất thưởng / phạt trong tháng
        Map<UUID, List<AdjustmentDto>> adjustmentsByStaff = new HashMap<>();
        jdbc.query("""
                SELECT pa.id, pa.delivery_person_id, dp.full_name AS staff_name, pa.payroll_month,
                       pa.kind, pa.amount, pa.reason, pa.status, u.full_name AS proposed_by_name, pa.created_at
                FROM payroll_adjustments pa
                JOIN delivery_persons dp ON dp.id = pa.delivery_person_id
                JOIN users u ON u.id = pa.proposed_by
                WHERE pa.payroll_month = ?
                ORDER BY pa.created_at DESC
                """,
                rs -> {
                    UUID staffId = rs.getObject("delivery_person_id", UUID.class);
                    adjustmentsByStaff.computeIfAbsent(staffId, k -> new ArrayList<>())
                            .add(new AdjustmentDto(
                                    rs.getObject("id", UUID.class),
                                    staffId,
                                    rs.getString("staff_name"),
                                    rs.getString("payroll_month"),
                                    rs.getString("kind"),
                                    rs.getLong("amount"),
                                    rs.getString("reason"),
                                    rs.getString("status"),
                                    rs.getString("proposed_by_name"),
                                    rs.getTimestamp("created_at").toInstant().toString()));
                },
                monthKey);

        Map<UUID, MonthlyRecordMeta> recordMap = new HashMap<>();
        jdbc.query("""
                SELECT delivery_person_id, extra_bonus, status, note
                FROM payroll_monthly_records
                WHERE payroll_month = ?
                """,
                rs -> {
                    recordMap.put(
                            rs.getObject("delivery_person_id", UUID.class),
                            new MonthlyRecordMeta(rs.getLong("extra_bonus"), rs.getString("status"), rs.getString("note")));
                },
                monthKey);

        // Xếp hạng Top 1 / Top 2 / Top 3 hiệu suất
        Map<UUID, Integer> rankMap = new HashMap<>();
        List<StaffBase> eligibleForTop = staffList.stream()
                .filter(s -> {
                    PerfMetrics p = perfMap.getOrDefault(s.id(), PerfMetrics.ZERO);
                    long unpaidDays = attendanceByStaff.getOrDefault(s.id(), List.of()).stream()
                            .filter(a -> "UNPAID_LEAVE".equals(a.status())).count();
                    return p.completedOrders() >= settings.minOrdersForTop() && unpaidDays <= 2 && p.revenue() > 0;
                })
                .sorted(Comparator
                        .comparingLong((StaffBase s) -> perfMap.getOrDefault(s.id(), PerfMetrics.ZERO).revenue()).reversed()
                        .thenComparingInt((StaffBase s) -> perfMap.getOrDefault(s.id(), PerfMetrics.ZERO).completedOrders()).reversed())
                .toList();
        for (int i = 0; i < Math.min(3, eligibleForTop.size()); i++) {
            rankMap.put(eligibleForTop.get(i).id(), i + 1);
        }

        List<StaffPayrollRowDto> rows = new ArrayList<>();
        long sumGross = 0;
        long sumBonus = 0;
        long sumAdvance = 0;
        long sumShortage = 0;
        long sumNet = 0;
        int pendingAdjustmentCount = 0;

        for (StaffBase s : staffList) {
            List<AttendanceEntryDto> att = attendanceByStaff.getOrDefault(s.id(), List.of());
            double workedDays = 0;
            double overtimeHours = 0;
            int fullDays = 0;
            int halfDays = 0;
            int paidLeaveDays = 0;
            int unpaidLeaveDays = 0;
            for (AttendanceEntryDto a : att) {
                overtimeHours += a.overtimeHours();
                switch (a.status()) {
                    case "FULL" -> { fullDays++; workedDays += 1.0; }
                    case "HALF" -> { halfDays++; workedDays += 0.5; }
                    case "PAID_LEAVE" -> { paidLeaveDays++; workedDays += 1.0; }
                    case "UNPAID_LEAVE" -> unpaidLeaveDays++;
                }
            }

            long earnedBaseSalary = Math.round((s.baseSalary() * workedDays) / Math.max(1, s.standardWorkDays()));
            long overtimePay = Math.round(overtimeHours * OVERTIME_RATE_PER_HOUR);
            PerfMetrics perf = perfMap.getOrDefault(s.id(), PerfMetrics.ZERO);
            Integer rank = rankMap.get(s.id());
            long rankBonus = rank == null ? 0L : switch (rank) {
                case 1 -> settings.top1Bonus();
                case 2 -> settings.top2Bonus();
                case 3 -> settings.top3Bonus();
                default -> 0L;
            };
            long kpiBonus = perf.completedOrders() > settings.kpiOrderThreshold()
                    ? (long) (perf.completedOrders() - settings.kpiOrderThreshold()) * settings.kpiBonusPerOrder()
                    : 0L;
            long attendanceBonus = (workedDays >= s.standardWorkDays() && unpaidLeaveDays == 0)
                    ? settings.perfectAttendanceBonus()
                    : 0L;

            List<AdjustmentDto> staffAdj = adjustmentsByStaff.getOrDefault(s.id(), List.of());
            long approvedBonusAdj = 0;
            long approvedPenaltyAdj = 0;
            for (AdjustmentDto adj : staffAdj) {
                if ("PENDING".equals(adj.status())) pendingAdjustmentCount++;
                if ("APPROVED".equals(adj.status())) {
                    if ("BONUS".equals(adj.kind())) approvedBonusAdj += adj.amount();
                    else if ("PENALTY".equals(adj.kind())) approvedPenaltyAdj += adj.amount();
                }
            }

            MonthlyRecordMeta meta = recordMap.getOrDefault(s.id(), new MonthlyRecordMeta(0L, "DRAFT", null));
            long extraBonus = meta.extraBonus() + approvedBonusAdj;
            long totalBonus = rankBonus + kpiBonus + attendanceBonus + extraBonus;

            List<AdvanceDto> staffAdvances = advancesByStaff.getOrDefault(s.id(), List.of());
            long totalAdvance = staffAdvances.stream().mapToLong(AdvanceDto::amount).sum();

            List<ShortageDto> staffShortages = shortagesByStaff.getOrDefault(s.id(), List.of());
            long shortageDeduction = approvedPenaltyAdj;
            long openShortageBalance = 0;
            for (ShortageDto sh : staffShortages) {
                long remaining = Math.max(0, sh.amount() - sh.repaidAmount());
                if ("OPEN".equals(sh.status()) && remaining > 0) {
                    openShortageBalance += remaining;
                    if ("DEDUCT_SALARY".equals(sh.resolution())) {
                        shortageDeduction += remaining;
                    } else if ("INSTALLMENT".equals(sh.resolution())) {
                        shortageDeduction += sh.monthlyDeduction() > 0 ? Math.min(remaining, sh.monthlyDeduction()) : remaining;
                    }
                }
            }

            boolean advanceEligible = workedDays >= settings.minWorkDaysForAdvance();
            long maxAllowedAdvance = advanceEligible
                    ? Math.max(0L, Math.round(earnedBaseSalary * (settings.maxAdvancePercent() / 100.0)) - totalAdvance - openShortageBalance)
                    : 0L;

            long allowance = workedDays > 0 ? s.fuelAllowance() : 0L;
            long grossSalary = earnedBaseSalary + overtimePay + allowance + totalBonus;
            long netSalary = Math.max(0L, grossSalary - totalAdvance - shortageDeduction);

            sumGross += grossSalary;
            sumBonus += totalBonus;
            sumAdvance += totalAdvance;
            sumShortage += shortageDeduction;
            sumNet += netSalary;

            rows.add(new StaffPayrollRowDto(
                    s.id(), s.fullName(), s.phone(), s.active(),
                    s.baseSalary(), s.standardWorkDays(), s.fuelAllowance(),
                    workedDays, overtimeHours, overtimePay, fullDays, halfDays, paidLeaveDays, unpaidLeaveDays,
                    perf.completedOrders(), perf.revenue(), rank,
                    earnedBaseSalary, allowance, rankBonus, kpiBonus, attendanceBonus, extraBonus, totalBonus,
                    approvedPenaltyAdj, totalAdvance, advanceEligible, maxAllowedAdvance,
                    shortageDeduction, openShortageBalance, grossSalary, netSalary,
                    meta.status(), meta.note(),
                    att, staffAdvances, staffShortages, staffAdj));
        }

        // Toàn bộ lịch nghỉ trong tháng (cả PAID_LEAVE & UNPAID_LEAVE) để hiển thị trên Calendar kiểu iPhone
        List<LeaveSlotDto> leaveCalendar = jdbc.query("""
                SELECT sa.id, sa.work_date, sa.delivery_person_id, dp.full_name, sa.status, sa.note
                FROM staff_attendance sa
                JOIN delivery_persons dp ON dp.id = sa.delivery_person_id
                WHERE sa.status IN ('PAID_LEAVE', 'UNPAID_LEAVE') AND sa.work_date BETWEEN ? AND ?
                ORDER BY sa.work_date ASC, dp.full_name ASC
                """,
                (rs, rowNum) -> new LeaveSlotDto(
                        rs.getObject("id", UUID.class),
                        rs.getDate("work_date").toLocalDate().toString(),
                        rs.getObject("delivery_person_id", UUID.class),
                        rs.getString("full_name"),
                        rs.getString("status"),
                        rs.getString("note")),
                Date.valueOf(fromDate), Date.valueOf(toDate));

        boolean payrollInitialized = !recordMap.isEmpty();

        return new MonthlyPayrollResponse(
                monthKey,
                ym.lengthOfMonth(),
                payrollInitialized,
                pendingAdjustmentCount,
                settings,
                new PayrollSummaryDto(rows.size(), sumGross, sumBonus, sumAdvance, sumShortage, sumNet),
                leaveCalendar,
                rows);
    }

    /** Danh sách nhân viên nghỉ phép hôm nay để hiển thị cảnh báo ngay trên Dashboard. */
    public List<LeaveSlotDto> getTodayLeaves() {
        LocalDate today = LocalDate.now(VN_ZONE);
        return jdbc.query("""
                SELECT sa.id, sa.work_date, sa.delivery_person_id, dp.full_name, sa.status, sa.note
                FROM staff_attendance sa
                JOIN delivery_persons dp ON dp.id = sa.delivery_person_id
                WHERE sa.work_date = ? AND sa.status IN ('PAID_LEAVE', 'UNPAID_LEAVE')
                ORDER BY dp.full_name ASC
                """,
                (rs, rowNum) -> new LeaveSlotDto(
                        rs.getObject("id", UUID.class),
                        rs.getDate("work_date").toLocalDate().toString(),
                        rs.getObject("delivery_person_id", UUID.class),
                        rs.getString("full_name"),
                        rs.getString("status"),
                        rs.getString("note")),
                Date.valueOf(today));
    }

    /** Chấm công / đăng ký nghỉ phép 1 ngày cho 1 nhân viên (khóa cứng 3 ngày nghỉ có lương & không trùng lịch). */
    @Transactional
    public AttendanceEntryDto upsertAttendance(UpsertAttendanceRequest req, UUID actorId) {
        requireDeliveryPerson(req.deliveryPersonId());
        LocalDate workDate = parseDate(req.workDate());
        String status = normalizeAttendanceStatus(req.status());
        double overtime = req.overtimeHours() == null ? 0.0 : Math.max(0.0, Math.min(16.0, req.overtimeHours()));
        if ("PAID_LEAVE".equals(status) || "UNPAID_LEAVE".equals(status)) {
            overtime = 0.0;
        }
        BonusSettingsDto settings = getBonusSettings();

        if ("PAID_LEAVE".equals(status)) {
            List<String> conflictNames = jdbc.queryForList("""
                    SELECT dp.full_name
                    FROM staff_attendance sa
                    JOIN delivery_persons dp ON dp.id = sa.delivery_person_id
                    WHERE sa.work_date = ? AND sa.status = 'PAID_LEAVE' AND sa.delivery_person_id <> ?
                    """, String.class, Date.valueOf(workDate), req.deliveryPersonId());
            if (!conflictNames.isEmpty()) {
                throw new BusinessException(HttpStatus.CONFLICT, "PAID_LEAVE_DATE_CONFLICT",
                        "Ngày " + workDate + " đã có nhân viên " + conflictNames.get(0)
                                + " đăng ký nghỉ có lương. Không được phép trùng lịch nghỉ!");
            }

            YearMonth ym = YearMonth.from(workDate);
            Integer usedPaidLeaves = jdbc.queryForObject("""
                    SELECT COUNT(*) FROM staff_attendance
                    WHERE delivery_person_id = ? AND status = 'PAID_LEAVE'
                      AND work_date BETWEEN ? AND ? AND work_date <> ?
                    """, Integer.class, req.deliveryPersonId(),
                    Date.valueOf(ym.atDay(1)), Date.valueOf(ym.atEndOfMonth()), Date.valueOf(workDate));
            if (usedPaidLeaves != null && usedPaidLeaves >= settings.maxPaidLeaveDays()) {
                throw new BusinessException(HttpStatus.CONFLICT, "PAID_LEAVE_LIMIT_EXCEEDED",
                        "Nhân viên đã dùng hết " + settings.maxPaidLeaveDays()
                                + " ngày nghỉ có lương trong tháng " + ym + ".");
            }
        }

        try {
            UUID id = jdbc.queryForObject("""
                    INSERT INTO staff_attendance (delivery_person_id, work_date, status, overtime_hours, note, updated_by)
                    VALUES (?, ?, ?, ?, ?, ?)
                    ON CONFLICT (delivery_person_id, work_date)
                    DO UPDATE SET status = EXCLUDED.status,
                                  overtime_hours = EXCLUDED.overtime_hours,
                                  note = EXCLUDED.note,
                                  updated_by = EXCLUDED.updated_by,
                                  updated_at = now()
                    RETURNING id
                    """, UUID.class,
                    req.deliveryPersonId(), Date.valueOf(workDate), status, BigDecimal.valueOf(overtime), blankToNull(req.note()), actorId);
            auditService.record(actorId, "PAYROLL_ATTENDANCE", "staff_attendance", id.toString(), null,
                    Map.of("deliveryPersonId", req.deliveryPersonId().toString(), "workDate", workDate.toString(), "status", status));
            return new AttendanceEntryDto(id, req.deliveryPersonId(), workDate.toString(), status, overtime, blankToNull(req.note()));
        } catch (DuplicateKeyException ex) {
            throw new BusinessException(HttpStatus.CONFLICT, "PAID_LEAVE_DATE_CONFLICT",
                    "Ngày " + workDate + " đã có nhân viên khác đăng ký nghỉ có lương.");
        }
    }

    /** Xóa 1 bản ghi chấm công / hủy đăng ký nghỉ phép. */
    @Transactional
    public void deleteAttendance(UUID deliveryPersonId, String workDateStr, UUID actorId) {
        LocalDate workDate = parseDate(workDateStr);
        jdbc.update("DELETE FROM staff_attendance WHERE delivery_person_id = ? AND work_date = ?",
                deliveryPersonId, Date.valueOf(workDate));
        auditService.record(actorId, "PAYROLL_ATTENDANCE_DELETE", "staff_attendance",
                deliveryPersonId + ":" + workDate, null, Map.of("workDate", workDate.toString()));
    }

    /** Lưu chấm công hàng loạt cho nhiều / tất cả nhân viên trong cùng 1 ngày. */
    @Transactional
    public int batchSaveAttendance(BatchAttendanceRequest req, UUID actorId) {
        if (req.entries() == null || req.entries().isEmpty()) return 0;
        int count = 0;
        for (UpsertAttendanceRequest entry : req.entries()) {
            upsertAttendance(entry, actorId);
            count++;
        }
        return count;
    }

    /** Chấm đủ công nhanh cho toàn bộ nhân viên đang làm trong 1 ngày (bỏ qua nhân viên đã đăng ký nghỉ). */
    @Transactional
    public int markAllFullForDate(String dateStr, UUID actorId) {
        LocalDate workDate = dateStr == null || dateStr.isBlank() ? LocalDate.now(VN_ZONE) : parseDate(dateStr);
        int updated = jdbc.update("""
                INSERT INTO staff_attendance (delivery_person_id, work_date, status, overtime_hours, note, updated_by)
                SELECT id, ?, 'FULL', 0, 'Chấm công nhanh', ?
                FROM delivery_persons
                WHERE is_active = TRUE
                ON CONFLICT (delivery_person_id, work_date) DO NOTHING
                """, Date.valueOf(workDate), actorId);
        auditService.record(actorId, "PAYROLL_MARK_ALL_FULL", "staff_attendance", workDate.toString(), null, Map.of("inserted", updated));
        return updated;
    }

    /** Tạo bảng lương tháng (ADMIN): khởi tạo bản ghi tháng cho toàn bộ nhân viên đang làm. */
    @Transactional
    public int initializeMonthPayroll(String monthParam, UUID actorId) {
        YearMonth ym = parseMonth(monthParam);
        ensureProfilesForAllDeliveryPersons();
        int inserted = jdbc.update("""
                INSERT INTO payroll_monthly_records (delivery_person_id, payroll_month, status)
                SELECT id, ?, 'DRAFT' FROM delivery_persons WHERE is_active = TRUE
                ON CONFLICT (delivery_person_id, payroll_month) DO NOTHING
                """, ym.toString());
        auditService.record(actorId, "PAYROLL_INITIALIZE", "payroll_monthly_records", ym.toString(), null, Map.of("created", inserted));
        return inserted;
    }

    /** Duyệt toàn bộ bảng lương tháng (ADMIN). */
    @Transactional
    public int approveAllMonth(String monthParam, UUID actorId) {
        YearMonth ym = parseMonth(monthParam);
        int count = jdbc.update("""
                INSERT INTO payroll_monthly_records (delivery_person_id, payroll_month, status, finalized_at, finalized_by)
                SELECT id, ?, 'FINALIZED', now(), ? FROM delivery_persons WHERE is_active = TRUE
                ON CONFLICT (delivery_person_id, payroll_month)
                DO UPDATE SET status = 'FINALIZED', finalized_at = now(), finalized_by = EXCLUDED.finalized_by
                """, ym.toString(), actorId);
        auditService.record(actorId, "PAYROLL_APPROVE_ALL", "payroll_monthly_records", ym.toString(), null, Map.of("approved", count));
        return count;
    }

    /** Đề xuất thưởng / phạt (MANAGER -> PENDING chờ Admin duyệt; ADMIN -> APPROVED áp dụng ngay). */
    @Transactional
    public AdjustmentDto createAdjustment(CreateAdjustmentRequest req, UUID actorId, boolean isAdmin) {
        requireDeliveryPerson(req.deliveryPersonId());
        if (req.amount() <= 0) {
            throw new BusinessException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", "Số tiền thưởng/phạt phải lớn hơn 0");
        }
        if (req.reason() == null || req.reason().isBlank()) {
            throw new BusinessException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", "Vui lòng nhập lý do thưởng/phạt");
        }
        String kind = req.kind() == null ? "" : req.kind().trim().toUpperCase(Locale.ROOT);
        if (!List.of("BONUS", "PENALTY").contains(kind)) {
            throw new BusinessException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", "Loại đề xuất phải là BONUS hoặc PENALTY");
        }
        YearMonth ym = parseMonth(req.payrollMonth());
        String status = isAdmin ? "APPROVED" : "PENDING";

        UUID id = jdbc.queryForObject("""
                INSERT INTO payroll_adjustments
                    (delivery_person_id, payroll_month, kind, amount, reason, status, proposed_by, reviewed_by, reviewed_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, CASE WHEN ? = 'APPROVED' THEN now() ELSE NULL END)
                RETURNING id
                """, UUID.class,
                req.deliveryPersonId(), ym.toString(), kind, req.amount(), req.reason().trim(), status,
                actorId, isAdmin ? actorId : null, status);

        auditService.record(actorId, "PAYROLL_ADJUSTMENT_PROPOSE", "payroll_adjustments", id.toString(), null,
                Map.of("kind", kind, "amount", req.amount(), "status", status));
        String staffName = jdbc.queryForObject("SELECT full_name FROM delivery_persons WHERE id = ?", String.class, req.deliveryPersonId());
        String actorName = jdbc.queryForObject("SELECT full_name FROM users WHERE id = ?", String.class, actorId);
        return new AdjustmentDto(id, req.deliveryPersonId(), staffName, ym.toString(), kind, req.amount(),
                req.reason().trim(), status, actorName, java.time.Instant.now().toString());
    }

    /** Duyệt / từ chối đề xuất thưởng phạt (chỉ ADMIN). */
    @Transactional
    public void reviewAdjustment(UUID id, boolean approve, UUID actorId) {
        String nextStatus = approve ? "APPROVED" : "REJECTED";
        int updated = jdbc.update("""
                UPDATE payroll_adjustments
                SET status = ?, reviewed_by = ?, reviewed_at = now()
                WHERE id = ?
                """, nextStatus, actorId, id);
        if (updated == 0) throw new ResourceNotFoundException("Không tìm thấy đề xuất thưởng/phạt");
        auditService.record(actorId, "PAYROLL_ADJUSTMENT_REVIEW", "payroll_adjustments", id.toString(), null, Map.of("status", nextStatus));
    }

    /** Ghi nhận ứng lương (kiểm tra mốc ngày công tối thiểu & trần % lương tích lũy). */
    @Transactional
    public AdvanceDto createAdvance(CreateAdvanceRequest req, UUID actorId) {
        requireDeliveryPerson(req.deliveryPersonId());
        if (req.amount() <= 0) {
            throw new BusinessException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", "Số tiền ứng phải lớn hơn 0");
        }
        LocalDate advDate = req.advanceDate() == null || req.advanceDate().isBlank()
                ? LocalDate.now(VN_ZONE)
                : parseDate(req.advanceDate());
        YearMonth ym = (req.payrollMonth() == null || req.payrollMonth().isBlank())
                ? YearMonth.from(advDate)
                : parseMonth(req.payrollMonth());

        MonthlyPayrollResponse payroll = getMonthlyPayroll(ym.toString());
        StaffPayrollRowDto staff = payroll.rows().stream()
                .filter(r -> r.deliveryPersonId().equals(req.deliveryPersonId()))
                .findFirst()
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy nhân viên trong bảng lương"));

        if (!staff.advanceEligible()) {
            throw new BusinessException(HttpStatus.CONFLICT, "ADVANCE_TOO_EARLY",
                    "Nhân viên mới đạt " + staff.workedDays() + " công — chỉ được ứng lương sau tối thiểu "
                            + payroll.settings().minWorkDaysForAdvance() + " ngày công.");
        }
        if (req.amount() > staff.maxAllowedAdvance()) {
            throw new BusinessException(HttpStatus.CONFLICT, "ADVANCE_EXCEEDS_LIMIT",
                    "Số tiền ứng vượt quá hạn mức cho phép (" + formatVnd(staff.maxAllowedAdvance())
                            + " — tối đa " + payroll.settings().maxAdvancePercent() + "% lương tích lũy).");
        }

        UUID id = jdbc.queryForObject("""
                INSERT INTO staff_salary_advances (delivery_person_id, payroll_month, advance_date, amount, note, created_by)
                VALUES (?, ?, ?, ?, ?, ?) RETURNING id
                """, UUID.class, req.deliveryPersonId(), ym.toString(), Date.valueOf(advDate), req.amount(), blankToNull(req.note()), actorId);
        auditService.record(actorId, "PAYROLL_ADVANCE", "staff_salary_advances", id.toString(), null,
                Map.of("deliveryPersonId", req.deliveryPersonId().toString(), "amount", req.amount(), "month", ym.toString()));
        return new AdvanceDto(id, req.deliveryPersonId(), ym.toString(), advDate.toString(), req.amount(), blankToNull(req.note()));
    }

    /** Ghi nhận thiếu quỹ / mất tiền / đền vỏ của nhân viên giao hàng. */
    @Transactional
    public ShortageDto createShortage(CreateShortageRequest req, UUID actorId) {
        requireDeliveryPerson(req.deliveryPersonId());
        if (req.amount() <= 0) {
            throw new BusinessException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", "Số tiền thiếu quỹ phải lớn hơn 0");
        }
        LocalDate incDate = req.incidentDate() == null || req.incidentDate().isBlank()
                ? LocalDate.now(VN_ZONE)
                : parseDate(req.incidentDate());
        String monthKey = YearMonth.from(incDate).toString();
        String category = req.category() == null ? "CASH_LOSS" : req.category().trim().toUpperCase(Locale.ROOT);
        if (!List.of("CASH_LOSS", "SHELL_LOSS", "OTHER").contains(category)) {
            throw new BusinessException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", "Phân loại thiếu quỹ không hợp lệ");
        }
        String resolution = req.resolution() == null ? "DEDUCT_SALARY" : req.resolution().trim().toUpperCase(Locale.ROOT);
        if (!List.of("REPAID_SAME_DAY", "DEDUCT_SALARY", "INSTALLMENT").contains(resolution)) {
            throw new BusinessException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", "Hình thức xử lý không hợp lệ");
        }
        boolean repaidNow = "REPAID_SAME_DAY".equals(resolution);
        long repaid = repaidNow ? req.amount() : 0L;
        String status = repaidNow ? "SETTLED" : "OPEN";
        long monthlyDed = "INSTALLMENT".equals(resolution) && req.monthlyDeduction() != null && req.monthlyDeduction() > 0
                ? Math.min(req.amount(), req.monthlyDeduction())
                : req.amount();

        UUID id = jdbc.queryForObject("""
                INSERT INTO staff_cash_shortages
                    (delivery_person_id, incident_date, payroll_month, category, amount, repaid_amount, resolution, monthly_deduction, status, note, created_by)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING id
                """, UUID.class,
                req.deliveryPersonId(), Date.valueOf(incDate), monthKey, category, req.amount(), repaid,
                resolution, monthlyDed, status, blankToNull(req.note()), actorId);
        auditService.record(actorId, "PAYROLL_SHORTAGE", "staff_cash_shortages", id.toString(), null,
                Map.of("deliveryPersonId", req.deliveryPersonId().toString(), "amount", req.amount(), "resolution", resolution));
        return new ShortageDto(id, req.deliveryPersonId(), incDate.toString(), monthKey, category,
                req.amount(), repaid, resolution, monthlyDed, status, blankToNull(req.note()));
    }

    @Transactional
    public void repayShortage(UUID shortageId, long repayAmount, UUID actorId) {
        if (repayAmount <= 0) {
            throw new BusinessException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", "Số tiền bù phải lớn hơn 0");
        }
        List<long[]> rows = jdbc.query("SELECT amount, repaid_amount FROM staff_cash_shortages WHERE id = ?",
                (rs, i) -> new long[]{rs.getLong("amount"), rs.getLong("repaid_amount")}, shortageId);
        if (rows.isEmpty()) throw new ResourceNotFoundException("Không tìm thấy khoản thiếu quỹ");
        long amount = rows.get(0)[0];
        long repaidBefore = rows.get(0)[1];
        long remaining = Math.max(0, amount - repaidBefore);
        if (repayAmount > remaining) {
            throw new BusinessException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR",
                    "Số tiền bù không được vượt quá phần còn thiếu (" + formatVnd(remaining) + ")");
        }
        long newRepaid = repaidBefore + repayAmount;
        String newStatus = newRepaid >= amount ? "SETTLED" : "OPEN";
        jdbc.update("UPDATE staff_cash_shortages SET repaid_amount = ?, status = ? WHERE id = ?",
                newRepaid, newStatus, shortageId);
        auditService.record(actorId, "PAYROLL_SHORTAGE_REPAY", "staff_cash_shortages", shortageId.toString(),
                Map.of("repaidBefore", repaidBefore), Map.of("repaidAfter", newRepaid, "status", newStatus));
    }

    @Transactional
    public void updateStaffSalary(UUID deliveryPersonId, UpdateStaffSalaryRequest req, UUID actorId) {
        requireDeliveryPerson(deliveryPersonId);
        if (req.baseSalary() < 0 || req.fuelAllowance() < 0 || req.standardWorkDays() < 1 || req.standardWorkDays() > 31) {
            throw new BusinessException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", "Thông số lương không hợp lệ");
        }
        jdbc.update("""
                INSERT INTO staff_salary_profiles (delivery_person_id, base_salary, standard_work_days, fuel_allowance, updated_at)
                VALUES (?, ?, ?, ?, now())
                ON CONFLICT (delivery_person_id)
                DO UPDATE SET base_salary = EXCLUDED.base_salary,
                              standard_work_days = EXCLUDED.standard_work_days,
                              fuel_allowance = EXCLUDED.fuel_allowance,
                              updated_at = now()
                """, deliveryPersonId, req.baseSalary(), req.standardWorkDays(), req.fuelAllowance());

        if (req.payrollMonth() != null && !req.payrollMonth().isBlank()) {
            YearMonth ym = parseMonth(req.payrollMonth());
            long extra = req.extraBonus() == null ? 0L : Math.max(0L, req.extraBonus());
            jdbc.update("""
                    INSERT INTO payroll_monthly_records (delivery_person_id, payroll_month, extra_bonus, note)
                    VALUES (?, ?, ?, ?)
                    ON CONFLICT (delivery_person_id, payroll_month)
                    DO UPDATE SET extra_bonus = EXCLUDED.extra_bonus, note = EXCLUDED.note
                    """, deliveryPersonId, ym.toString(), extra, blankToNull(req.note()));
        }
        auditService.record(actorId, "PAYROLL_PROFILE_UPDATE", "staff_salary_profiles", deliveryPersonId.toString(), null,
                Map.of("baseSalary", req.baseSalary(), "fuelAllowance", req.fuelAllowance()));
    }

    @Transactional
    public BonusSettingsDto updateBonusSettings(BonusSettingsDto req, UUID actorId) {
        jdbc.update("""
                UPDATE payroll_bonus_settings
                SET top1_bonus = ?, top2_bonus = ?, top3_bonus = ?, min_orders_for_top = ?,
                    kpi_order_threshold = ?, kpi_bonus_per_order = ?, perfect_attendance_bonus = ?,
                    max_paid_leave_days = ?, min_work_days_for_advance = ?, max_advance_percent = ?,
                    updated_at = now()
                WHERE id = 1
                """,
                Math.max(0, req.top1Bonus()), Math.max(0, req.top2Bonus()), Math.max(0, req.top3Bonus()),
                Math.max(0, req.minOrdersForTop()), Math.max(0, req.kpiOrderThreshold()),
                Math.max(0, req.kpiBonusPerOrder()), Math.max(0, req.perfectAttendanceBonus()),
                Math.max(0, Math.min(15, req.maxPaidLeaveDays())),
                Math.max(1, Math.min(31, req.minWorkDaysForAdvance())),
                Math.max(10, Math.min(95, req.maxAdvancePercent())));
        auditService.record(actorId, "PAYROLL_SETTINGS_UPDATE", "payroll_bonus_settings", "1", null,
                Map.of("top1Bonus", req.top1Bonus(), "maxPaidLeaveDays", req.maxPaidLeaveDays()));
        return getBonusSettings();
    }

    @Transactional
    public void finalizeStaffMonth(UUID deliveryPersonId, String monthParam, UUID actorId) {
        requireDeliveryPerson(deliveryPersonId);
        YearMonth ym = parseMonth(monthParam);
        jdbc.update("""
                INSERT INTO payroll_monthly_records (delivery_person_id, payroll_month, status, finalized_at, finalized_by)
                VALUES (?, ?, 'FINALIZED', now(), ?)
                ON CONFLICT (delivery_person_id, payroll_month)
                DO UPDATE SET status = 'FINALIZED', finalized_at = now(), finalized_by = EXCLUDED.finalized_by
                """, deliveryPersonId, ym.toString(), actorId);
        auditService.record(actorId, "PAYROLL_FINALIZE", "payroll_monthly_records",
                deliveryPersonId + ":" + ym, null, Map.of("status", "FINALIZED"));
    }

    public BonusSettingsDto getBonusSettings() {
        return jdbc.queryForObject("""
                SELECT top1_bonus, top2_bonus, top3_bonus, min_orders_for_top,
                       kpi_order_threshold, kpi_bonus_per_order, perfect_attendance_bonus,
                       max_paid_leave_days, min_work_days_for_advance, max_advance_percent
                FROM payroll_bonus_settings WHERE id = 1
                """, (rs, i) -> new BonusSettingsDto(
                rs.getLong("top1_bonus"),
                rs.getLong("top2_bonus"),
                rs.getLong("top3_bonus"),
                rs.getInt("min_orders_for_top"),
                rs.getInt("kpi_order_threshold"),
                rs.getLong("kpi_bonus_per_order"),
                rs.getLong("perfect_attendance_bonus"),
                rs.getInt("max_paid_leave_days"),
                rs.getInt("min_work_days_for_advance"),
                rs.getInt("max_advance_percent")));
    }

    private void ensureProfilesForAllDeliveryPersons() {
        jdbc.update("""
                INSERT INTO staff_salary_profiles (delivery_person_id)
                SELECT id FROM delivery_persons
                ON CONFLICT (delivery_person_id) DO NOTHING
                """);
    }

    private void requireDeliveryPerson(UUID id) {
        Boolean exists = jdbc.queryForObject("SELECT EXISTS(SELECT 1 FROM delivery_persons WHERE id = ?)", Boolean.class, id);
        if (!Boolean.TRUE.equals(exists)) {
            throw new ResourceNotFoundException("Không tìm thấy nhân viên giao hàng");
        }
    }

    private static YearMonth parseMonth(String value) {
        if (value == null || value.isBlank()) return YearMonth.now(VN_ZONE);
        try {
            return YearMonth.parse(value.trim());
        } catch (DateTimeParseException ex) {
            throw new BusinessException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", "Tháng bảng lương phải đúng định dạng YYYY-MM");
        }
    }

    private static LocalDate parseDate(String value) {
        try {
            return LocalDate.parse(value.trim());
        } catch (Exception ex) {
            throw new BusinessException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", "Ngày không hợp lệ (YYYY-MM-DD)");
        }
    }

    private static String normalizeAttendanceStatus(String status) {
        String s = status == null ? "" : status.trim().toUpperCase(Locale.ROOT);
        if (!List.of("FULL", "HALF", "PAID_LEAVE", "UNPAID_LEAVE").contains(s)) {
            throw new BusinessException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", "Trạng thái chấm công không hợp lệ");
        }
        return s;
    }

    private static String blankToNull(String v) {
        return v == null || v.isBlank() ? null : v.trim();
    }

    private static String formatVnd(long amount) {
        return String.format(Locale.forLanguageTag("vi-VN"), "%,dđ", amount);
    }

    private record StaffBase(UUID id, String fullName, String phone, boolean active, long baseSalary, int standardWorkDays, long fuelAllowance) {}
    private record PerfMetrics(int completedOrders, long revenue) { static final PerfMetrics ZERO = new PerfMetrics(0, 0); }
    private record MonthlyRecordMeta(long extraBonus, String status, String note) {}

    public record BonusSettingsDto(
            long top1Bonus, long top2Bonus, long top3Bonus, int minOrdersForTop,
            int kpiOrderThreshold, long kpiBonusPerOrder, long perfectAttendanceBonus,
            int maxPaidLeaveDays, int minWorkDaysForAdvance, int maxAdvancePercent) {}

    public record AttendanceEntryDto(UUID id, UUID deliveryPersonId, String workDate, String status, double overtimeHours, String note) {}
    public record AdvanceDto(UUID id, UUID deliveryPersonId, String payrollMonth, String advanceDate, long amount, String note) {}
    public record ShortageDto(
            UUID id, UUID deliveryPersonId, String incidentDate, String payrollMonth, String category,
            long amount, long repaidAmount, String resolution, long monthlyDeduction, String status, String note) {}
    public record AdjustmentDto(
            UUID id, UUID deliveryPersonId, String staffName, String payrollMonth,
            String kind, long amount, String reason, String status, String proposedByName, String createdAt) {}
    public record LeaveSlotDto(UUID id, String workDate, UUID deliveryPersonId, String fullName, String status, String note) {}
    public record PayrollSummaryDto(int staffCount, long totalGross, long totalBonus, long totalAdvance, long totalShortage, long totalNet) {}

    public record StaffPayrollRowDto(
            UUID deliveryPersonId, String fullName, String phone, boolean active,
            long baseSalary, int standardWorkDays, long fuelAllowance,
            double workedDays, double overtimeHours, long overtimePay,
            int fullDays, int halfDays, int paidLeaveDays, int unpaidLeaveDays,
            int completedOrders, long deliveredRevenue, Integer performanceRank,
            long earnedBaseSalary, long allowance, long rankBonus, long kpiBonus, long attendanceBonus, long extraBonus, long totalBonus,
            long penaltyTotal, long totalAdvance, boolean advanceEligible, long maxAllowedAdvance,
            long shortageDeduction, long openShortageBalance, long grossSalary, long netSalary,
            String status, String note,
            List<AttendanceEntryDto> attendance, List<AdvanceDto> advances, List<ShortageDto> shortages, List<AdjustmentDto> adjustments) {}

    public record MonthlyPayrollResponse(
            String month, int daysInMonth, boolean payrollInitialized, int pendingAdjustmentCount,
            BonusSettingsDto settings, PayrollSummaryDto summary,
            List<LeaveSlotDto> leaveCalendar, List<StaffPayrollRowDto> rows) {}

    public record UpsertAttendanceRequest(UUID deliveryPersonId, String workDate, String status, Double overtimeHours, String note) {}
    public record BatchAttendanceRequest(List<UpsertAttendanceRequest> entries) {}
    public record CreateAdjustmentRequest(UUID deliveryPersonId, String payrollMonth, String kind, long amount, String reason) {}
    public record ReviewAdjustmentRequest(boolean approve) {}
    public record CreateAdvanceRequest(UUID deliveryPersonId, String payrollMonth, String advanceDate, long amount, String note) {}
    public record CreateShortageRequest(UUID deliveryPersonId, String incidentDate, String category, long amount, String resolution, Long monthlyDeduction, String note) {}
    public record RepayShortageRequest(long amount) {}
    public record UpdateStaffSalaryRequest(long baseSalary, int standardWorkDays, long fuelAllowance, String payrollMonth, Long extraBonus, String note) {}
}
