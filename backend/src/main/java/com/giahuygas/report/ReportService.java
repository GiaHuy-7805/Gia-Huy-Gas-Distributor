package com.giahuygas.report;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.sql.Date;
import java.time.DayOfWeek;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.YearMonth;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
public class ReportService {

    private static final ZoneId VN_ZONE = ZoneId.of("Asia/Ho_Chi_Minh");
    private static final DateTimeFormatter DM_FMT = DateTimeFormatter.ofPattern("dd/MM");
    private static final DateTimeFormatter MY_FMT = DateTimeFormatter.ofPattern("MM/yyyy");

    private final JdbcTemplate jdbc;

    public ReportService(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @Transactional(readOnly = true)
    public ManagementDashboardDto getDashboard() {
        LocalDateTime nowVn = LocalDateTime.now(VN_ZONE);
        LocalDate today = nowVn.toLocalDate();
        LocalDate yesterday = today.minusDays(1);
        Instant yesterdaySameHour = nowVn.minusDays(1).atZone(VN_ZONE).toInstant();
        Instant yesterdayStart = yesterday.atStartOfDay(VN_ZONE).toInstant();

        long todayRev = queryLong("""
                SELECT COALESCE(SUM(goods_amount), 0) FROM orders
                WHERE order_status = 'COMPLETED'
                  AND (completed_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date = ?
                """, Date.valueOf(today));
        long yesterdayRevSameHour = queryLong("""
                SELECT COALESCE(SUM(goods_amount), 0) FROM orders
                WHERE order_status = 'COMPLETED'
                  AND completed_at >= ? AND completed_at <= ?
                """, java.sql.Timestamp.from(yesterdayStart), java.sql.Timestamp.from(yesterdaySameHour));

        long completedToday = queryLong("""
                SELECT COUNT(*) FROM orders
                WHERE order_status = 'COMPLETED'
                  AND (created_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date = ?
                """, Date.valueOf(today));
        long draftToday = queryLong("""
                SELECT COUNT(*) FROM orders
                WHERE order_status = 'DRAFT'
                  AND (created_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date = ?
                """, Date.valueOf(today));
        long deliveryToday = queryLong("""
                SELECT COUNT(*) FROM orders
                WHERE order_status <> 'CANCELLED' AND fulfillment_type = 'DELIVERY'
                  AND (created_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date = ?
                """, Date.valueOf(today));
        long counterToday = queryLong("""
                SELECT COUNT(*) FROM orders
                WHERE order_status <> 'CANCELLED' AND fulfillment_type = 'PICKUP'
                  AND (created_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date = ?
                """, Date.valueOf(today));

        long fullCylinders = queryLong("""
                SELECT COALESCE(SUM(ib.full_quantity), 0)
                FROM inventory_balances ib JOIN products p ON p.id = ib.product_id
                WHERE p.has_shell = TRUE
                """);
        long emptyShells = queryLong("SELECT COALESCE(SUM(quantity_on_hand), 0) FROM empty_shell_balances");

        List<LowStockDto> lowStock = jdbc.query("""
                SELECT p.id, p.name, b.name AS brand_name,
                       COALESCE(ib.full_quantity, 0) AS qty, c.min_stock_default AS min_stock
                FROM products p
                JOIN product_categories c ON c.id = p.category_id
                JOIN brands b ON b.id = p.brand_id
                LEFT JOIN inventory_balances ib ON ib.warehouse_id = c.warehouse_id AND ib.product_id = p.id
                WHERE p.is_active = TRUE AND COALESCE(ib.full_quantity, 0) < c.min_stock_default
                ORDER BY (c.min_stock_default - COALESCE(ib.full_quantity, 0)) DESC
                LIMIT 10
                """,
                (rs, rowNum) -> new LowStockDto(
                        rs.getObject("id", UUID.class),
                        rs.getString("name") + " · " + rs.getString("brand_name"),
                        rs.getLong("qty"),
                        rs.getLong("min_stock")));

        long belowMinCount = queryLong("""
                SELECT COUNT(*) FROM products p
                JOIN product_categories c ON c.id = p.category_id
                LEFT JOIN inventory_balances ib ON ib.warehouse_id = c.warehouse_id AND ib.product_id = p.id
                WHERE p.is_active = TRUE AND COALESCE(ib.full_quantity, 0) < c.min_stock_default
                """);

        LocalDate upcomingLimit = today.plusDays(3);
        long totalDebt = queryLong("SELECT COALESCE(SUM(amount_due - amount_paid), 0) FROM receivables WHERE amount_due > amount_paid");
        long debtCustomersAttention = queryLong("""
                SELECT COUNT(DISTINCT customer_id) FROM receivables
                WHERE amount_due > amount_paid AND due_date <= ?
                """, Date.valueOf(upcomingLimit));
        long overdueCustomers = queryLong("""
                SELECT COUNT(DISTINCT customer_id) FROM receivables
                WHERE amount_due > amount_paid AND due_date < ?
                """, Date.valueOf(today));

        List<DueDebtDto> dueDebts = jdbc.query("""
                SELECT c.id AS customer_id, c.name AS customer_name, r.due_date,
                       SUM(r.amount_due - r.amount_paid) AS amount
                FROM receivables r
                JOIN customers c ON c.id = r.customer_id
                WHERE r.amount_due > r.amount_paid AND r.due_date <= ?
                GROUP BY c.id, c.name, r.due_date
                ORDER BY r.due_date ASC, amount DESC
                LIMIT 10
                """,
                (rs, rowNum) -> new DueDebtDto(
                        rs.getObject("customer_id", UUID.class),
                        rs.getString("customer_name"),
                        rs.getDate("due_date").toLocalDate().toString(),
                        rs.getLong("amount")),
                Date.valueOf(upcomingLimit));

        List<BorrowedShellDto> borrowedShells = jdbc.query("""
                SELECT c.id AS customer_id, c.name AS customer_name,
                       SUM(b.quantity_outstanding) AS shell_count,
                       MIN(b.updated_at) AS since_at
                FROM borrowed_shell_balances b
                JOIN customers c ON c.id = b.customer_id
                WHERE b.quantity_outstanding > 0
                GROUP BY c.id, c.name
                ORDER BY shell_count DESC, since_at ASC
                LIMIT 10
                """,
                (rs, rowNum) -> new BorrowedShellDto(
                        rs.getObject("customer_id", UUID.class),
                        rs.getString("customer_name"),
                        rs.getLong("shell_count"),
                        rs.getTimestamp("since_at").toInstant().atZone(VN_ZONE).toLocalDate().toString()));

        List<RecentOrderDto> recentOrders = jdbc.query("""
                SELECT o.id, o.code, c.name AS customer_name, o.created_at, o.order_status, o.total_amount
                FROM orders o
                JOIN customers c ON c.id = o.customer_id
                WHERE o.order_status <> 'CANCELLED'
                ORDER BY o.created_at DESC
                LIMIT 8
                """,
                (rs, rowNum) -> new RecentOrderDto(
                        rs.getObject("id", UUID.class),
                        rs.getString("code"),
                        rs.getString("customer_name"),
                        rs.getTimestamp("created_at").toInstant(),
                        mapOrderStatusToFe(rs.getString("order_status")),
                        rs.getLong("total_amount")));

        Map<String, DashboardRevenueSeriesDto> revenueSeries = new LinkedHashMap<>();
        revenueSeries.put("day", buildDaySeries(today));
        revenueSeries.put("week", buildWeekSeries(today));
        revenueSeries.put("month", buildMonthSeries(today));

        return new ManagementDashboardDto(
                new DashboardMetaDto(false, Instant.now()),
                buildTrend(todayRev, yesterdayRevSameHour),
                new TodayOrdersDto(completedToday + draftToday, completedToday, draftToday, deliveryToday, counterToday),
                new StockSummaryDto(fullCylinders, emptyShells, belowMinCount),
                new DebtSummaryDto(debtCustomersAttention, overdueCustomers, totalDebt),
                revenueSeries,
                lowStock,
                dueDebts,
                borrowedShells,
                recentOrders);
    }

    @Transactional(readOnly = true)
    public RevenueReportDto revenueReport(LocalDate from, LocalDate to, String granularityRaw, String groupRaw) {
        LocalDate end = to == null ? LocalDate.now(VN_ZONE) : to;
        LocalDate start = from == null ? end.minusDays(29) : from;
        if (start.isAfter(end)) {
            LocalDate tmp = start;
            start = end;
            end = tmp;
        }
        String granularity = normalizeGranularity(granularityRaw);
        String group = normalizeGroup(groupRaw);

        long days = ChronoUnit.DAYS.between(start, end) + 1;
        LocalDate prevEnd = start.minusDays(1);
        LocalDate prevStart = prevEnd.minusDays(days - 1);

        RevenueTotalsDto current = revenueTotals(start, end, group);
        RevenueTotalsDto previous = revenueTotals(prevStart, prevEnd, group);

        long leRev = revenueForRangeAndGroup(start, end, "LE");
        long quanRev = revenueForRangeAndGroup(start, end, "QUAN");

        List<RevenueBucketDto> buckets = buildReportBuckets(start, end, granularity, group, days);

        long shellSales = queryLong("""
                SELECT COALESCE(SUM(o.shell_charge_amount), 0)
                FROM orders o JOIN customers c ON c.id = o.customer_id
                WHERE o.order_status = 'COMPLETED'
                  AND (o.completed_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date BETWEEN ? AND ?
                  AND (? = 'ALL' OR c.group_code = ?)
                """, Date.valueOf(start), Date.valueOf(end), group, group);
        long storePayouts = queryLong("""
                SELECT COALESCE(SUM(o.store_payout_amount), 0)
                FROM orders o JOIN customers c ON c.id = o.customer_id
                WHERE o.order_status = 'COMPLETED'
                  AND (o.completed_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date BETWEEN ? AND ?
                  AND (? = 'ALL' OR c.group_code = ?)
                """, Date.valueOf(start), Date.valueOf(end), group, group);
        long cashCollected = queryLong("""
                SELECT COALESCE(SUM(p.amount), 0)
                FROM payments p JOIN customers c ON c.id = p.customer_id
                WHERE (p.received_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date BETWEEN ? AND ?
                  AND (? = 'ALL' OR c.group_code = ?)
                """, Date.valueOf(start), Date.valueOf(end), group, group);

        return new RevenueReportDto(
                new DateRangeDto(start.toString(), end.toString()),
                new DateRangeDto(prevStart.toString(), prevEnd.toString()),
                granularity,
                group,
                current,
                previous,
                buildDelta(current.revenue(), previous.revenue()),
                buildDelta(current.orderCount(), previous.orderCount()),
                Map.of("LE", leRev, "QUAN", quanRev),
                buckets,
                shellSales, storePayouts, cashCollected, cashCollected - storePayouts,
                Instant.now(),
                false);
    }

    @Transactional(readOnly = true)
    public InventoryReportDto inventoryReport() {
        List<InventoryReportRowDto> rows = jdbc.query("""
                SELECT p.id, p.name, b.name AS brand_name, p.unit, p.has_shell,
                       COALESCE(ib.full_quantity, 0) AS stock_qty,
                       CASE WHEN p.has_shell THEN COALESCE(esb.quantity_on_hand, 0) ELSE NULL END AS empty_shell_qty,
                       c.min_stock_default AS min_stock
                FROM products p
                JOIN product_categories c ON c.id = p.category_id
                JOIN brands b ON b.id = p.brand_id
                LEFT JOIN inventory_balances ib ON ib.warehouse_id = c.warehouse_id AND ib.product_id = p.id
                LEFT JOIN empty_shell_balances esb ON esb.warehouse_id = c.warehouse_id
                     AND esb.brand_id = p.brand_id AND esb.cylinder_weight_kg = p.cylinder_weight_kg
                WHERE p.is_active = TRUE
                ORDER BY (COALESCE(ib.full_quantity, 0) < c.min_stock_default) DESC, p.name ASC
                """,
                (rs, rowNum) -> {
                    long qty = rs.getLong("stock_qty");
                    long min = rs.getLong("min_stock");
                    long empty = rs.getLong("empty_shell_qty");
                    Long emptyQty = rs.wasNull() ? null : empty;
                    return new InventoryReportRowDto(
                            rs.getObject("id", UUID.class),
                            rs.getString("name") + " · " + rs.getString("brand_name"),
                            rs.getString("unit"),
                            rs.getBoolean("has_shell"),
                            qty, emptyQty, min, qty < min, Math.max(0, min - qty));
                });
        long totalFull = rows.stream().filter(InventoryReportRowDto::hasShell).mapToLong(InventoryReportRowDto::stockQty).sum();
        long totalEmpty = rows.stream().filter(r -> r.emptyShellQty() != null).mapToLong(InventoryReportRowDto::emptyShellQty).sum();
        long otherCount = rows.stream().filter(r -> !r.hasShell()).mapToLong(InventoryReportRowDto::stockQty).sum();
        long belowMin = rows.stream().filter(InventoryReportRowDto::belowMin).count();
        return new InventoryReportDto(totalFull, totalEmpty, otherCount, belowMin, rows, Instant.now(), false);
    }

    @Transactional(readOnly = true)
    public DebtReportDto debtReport(String groupRaw) {
        String group = normalizeGroup(groupRaw);
        LocalDate today = LocalDate.now(VN_ZONE);

        List<DebtCustomerRowDto> allCustomers = jdbc.query("""
                SELECT c.id, c.code, c.name, c.group_code,
                       SUM(r.amount_due - r.amount_paid) AS total_debt,
                       SUM(CASE WHEN r.due_date < ? THEN (r.amount_due - r.amount_paid) ELSE 0 END) AS overdue_debt,
                       SUM(CASE WHEN r.due_date = ? THEN (r.amount_due - r.amount_paid) ELSE 0 END) AS due_today_debt,
                       SUM(CASE WHEN r.due_date > ? THEN (r.amount_due - r.amount_paid) ELSE 0 END) AS not_due_debt,
                       MIN(r.due_date) AS earliest_due_date
                FROM receivables r
                JOIN customers c ON c.id = r.customer_id
                WHERE r.amount_due > r.amount_paid
                GROUP BY c.id, c.code, c.name, c.group_code
                ORDER BY total_debt DESC
                """,
                (rs, rowNum) -> new DebtCustomerRowDto(
                        rs.getObject("id", UUID.class),
                        rs.getString("code"),
                        rs.getString("name"),
                        "QUAN".equals(rs.getString("group_code")) ? "QUAN" : "LE",
                        rs.getLong("total_debt"),
                        rs.getLong("overdue_debt"),
                        rs.getLong("due_today_debt"),
                        rs.getLong("not_due_debt"),
                        rs.getDate("earliest_due_date") == null ? null : rs.getDate("earliest_due_date").toLocalDate().toString()),
                Date.valueOf(today), Date.valueOf(today), Date.valueOf(today));

        long leTotal = 0, leOverdue = 0, leCount = 0;
        long quanTotal = 0, quanOverdue = 0, quanCount = 0;
        for (DebtCustomerRowDto c : allCustomers) {
            if ("QUAN".equals(c.group())) {
                quanTotal += c.totalDebt();
                quanOverdue += c.overdueDebt();
                quanCount++;
            } else {
                leTotal += c.totalDebt();
                leOverdue += c.overdueDebt();
                leCount++;
            }
        }

        List<DebtCustomerRowDto> filtered = allCustomers.stream()
                .filter(c -> "ALL".equals(group) || c.group().equals(group))
                .toList();

        long totalDebt = filtered.stream().mapToLong(DebtCustomerRowDto::totalDebt).sum();
        long overdueAmt = filtered.stream().mapToLong(DebtCustomerRowDto::overdueDebt).sum();
        long overdueCnt = filtered.stream().filter(c -> c.overdueDebt() > 0).count();
        long dueTodayAmt = filtered.stream().mapToLong(DebtCustomerRowDto::dueTodayDebt).sum();
        long dueTodayCnt = filtered.stream().filter(c -> c.dueTodayDebt() > 0).count();
        long notDueAmt = filtered.stream().mapToLong(DebtCustomerRowDto::notDueDebt).sum();
        long notDueCnt = filtered.stream().filter(c -> c.notDueDebt() > 0).count();

        Map<String, GroupDebtSummaryDto> byGroup = Map.of(
                "LE", new GroupDebtSummaryDto(leTotal, leOverdue, leCount),
                "QUAN", new GroupDebtSummaryDto(quanTotal, quanOverdue, quanCount));

        return new DebtReportDto(
                group, totalDebt,
                new DebtBucketDto(overdueAmt, overdueCnt),
                new DebtBucketDto(dueTodayAmt, dueTodayCnt),
                new DebtBucketDto(notDueAmt, notDueCnt),
                byGroup,
                filtered.stream().limit(20).toList(),
                Instant.now(),
                false);
    }

    /* -------------------------------- Helpers -------------------------------- */

    private DashboardRevenueSeriesDto buildDaySeries(LocalDate today) {
        List<DashboardBucketDto> buckets = new ArrayList<>();
        for (int i = 6; i >= 0; i--) {
            LocalDate d = today.minusDays(i);
            long cur = revenueForRangeAndGroup(d, d, "ALL");
            long prev = revenueForRangeAndGroup(d.minusDays(7), d.minusDays(7), "ALL");
            buckets.add(new DashboardBucketDto(d.format(DM_FMT), cur, prev));
        }
        DashboardBucketDto last = buckets.getLast();
        return new DashboardRevenueSeriesDto(buckets, "cùng thứ tuần trước", buildTrend(last.amount(), last.previousAmount()));
    }

    private DashboardRevenueSeriesDto buildWeekSeries(LocalDate today) {
        LocalDate weekStart = today.with(DayOfWeek.MONDAY);
        List<DashboardBucketDto> buckets = new ArrayList<>();
        for (int i = 3; i >= 0; i--) {
            LocalDate s = weekStart.minusWeeks(i);
            LocalDate e = i == 0 ? today : s.plusDays(6);
            long cur = revenueForRangeAndGroup(s, e, "ALL");
            long prev = revenueForRangeAndGroup(s.minusWeeks(1), e.minusWeeks(1), "ALL");
            buckets.add(new DashboardBucketDto(s.format(DM_FMT) + "–" + e.format(DM_FMT), cur, prev));
        }
        DashboardBucketDto last = buckets.getLast();
        return new DashboardRevenueSeriesDto(buckets, "tuần trước", buildTrend(last.amount(), last.previousAmount()));
    }

    private DashboardRevenueSeriesDto buildMonthSeries(LocalDate today) {
        YearMonth curYm = YearMonth.from(today);
        List<DashboardBucketDto> buckets = new ArrayList<>();
        for (int i = 5; i >= 0; i--) {
            YearMonth ym = curYm.minusMonths(i);
            LocalDate s = ym.atDay(1);
            LocalDate e = i == 0 ? today : ym.atEndOfMonth();
            YearMonth prevYm = ym.minusMonths(1);
            LocalDate ps = prevYm.atDay(1);
            LocalDate pe = i == 0 ? prevYm.atDay(Math.min(today.getDayOfMonth(), prevYm.lengthOfMonth())) : prevYm.atEndOfMonth();
            long cur = revenueForRangeAndGroup(s, e, "ALL");
            long prev = revenueForRangeAndGroup(ps, pe, "ALL");
            buckets.add(new DashboardBucketDto(ym.format(MY_FMT), cur, prev));
        }
        DashboardBucketDto last = buckets.getLast();
        return new DashboardRevenueSeriesDto(buckets, "tháng trước", buildTrend(last.amount(), last.previousAmount()));
    }

    private List<RevenueBucketDto> buildReportBuckets(LocalDate start, LocalDate end, String granularity, String group, long totalDays) {
        List<RevenueBucketDto> out = new ArrayList<>();
        if ("MONTH".equals(granularity)) {
            YearMonth ym = YearMonth.from(start);
            YearMonth lastYm = YearMonth.from(end);
            while (!ym.isAfter(lastYm)) {
                LocalDate bs = ym.atDay(1).isBefore(start) ? start : ym.atDay(1);
                LocalDate be = ym.atEndOfMonth().isAfter(end) ? end : ym.atEndOfMonth();
                long cur = revenueForRangeAndGroup(bs, be, group);
                long prev = revenueForRangeAndGroup(bs.minusDays(totalDays), be.minusDays(totalDays), group);
                long orders = orderCountForRangeAndGroup(bs, be, group);
                out.add(new RevenueBucketDto(ym.toString(), "Thg " + ym.getMonthValue() + "/" + ym.getYear(), bs.toString(), be.toString(), cur, prev, orders));
                ym = ym.plusMonths(1);
            }
        } else if ("WEEK".equals(granularity)) {
            LocalDate cursor = start;
            while (!cursor.isAfter(end)) {
                LocalDate be = cursor.plusDays(6);
                if (be.isAfter(end)) be = end;
                long cur = revenueForRangeAndGroup(cursor, be, group);
                long prev = revenueForRangeAndGroup(cursor.minusDays(totalDays), be.minusDays(totalDays), group);
                long orders = orderCountForRangeAndGroup(cursor, be, group);
                out.add(new RevenueBucketDto(cursor.toString(), cursor.format(DM_FMT) + "–" + be.format(DM_FMT), cursor.toString(), be.toString(), cur, prev, orders));
                cursor = be.plusDays(1);
            }
        } else {
            LocalDate cursor = start;
            while (!cursor.isAfter(end)) {
                long cur = revenueForRangeAndGroup(cursor, cursor, group);
                long prev = revenueForRangeAndGroup(cursor.minusDays(totalDays), cursor.minusDays(totalDays), group);
                long orders = orderCountForRangeAndGroup(cursor, cursor, group);
                out.add(new RevenueBucketDto(cursor.toString(), cursor.format(DM_FMT), cursor.toString(), cursor.toString(), cur, prev, orders));
                cursor = cursor.plusDays(1);
            }
        }
        return out;
    }

    private RevenueTotalsDto revenueTotals(LocalDate start, LocalDate end, String group) {
        long rev = revenueForRangeAndGroup(start, end, group);
        long cnt = orderCountForRangeAndGroup(start, end, group);
        long cancelled = queryLong("""
                SELECT COUNT(*) FROM orders o JOIN customers c ON c.id = o.customer_id
                WHERE o.order_status = 'CANCELLED'
                  AND (o.cancelled_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date BETWEEN ? AND ?
                  AND (? = 'ALL' OR c.group_code = ?)
                """, Date.valueOf(start), Date.valueOf(end), group, group);
        return new RevenueTotalsDto(rev, cnt, cancelled);
    }

    private long revenueForRangeAndGroup(LocalDate start, LocalDate end, String group) {
        return queryLong("""
                SELECT COALESCE(SUM(o.goods_amount), 0)
                FROM orders o JOIN customers c ON c.id = o.customer_id
                WHERE o.order_status = 'COMPLETED'
                  AND (o.completed_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date BETWEEN ? AND ?
                  AND (? = 'ALL' OR c.group_code = ?)
                """, Date.valueOf(start), Date.valueOf(end), group, group);
    }

    private long orderCountForRangeAndGroup(LocalDate start, LocalDate end, String group) {
        return queryLong("""
                SELECT COUNT(*)
                FROM orders o JOIN customers c ON c.id = o.customer_id
                WHERE o.order_status = 'COMPLETED'
                  AND (o.completed_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date BETWEEN ? AND ?
                  AND (? = 'ALL' OR c.group_code = ?)
                """, Date.valueOf(start), Date.valueOf(end), group, group);
    }

    private static TrendValueDto buildTrend(long current, long previous) {
        Double pct = previous == 0 ? null : Math.round(((current - previous) * 1000.0) / previous) / 10.0;
        return new TrendValueDto(current, previous, pct);
    }

    private static DeltaDto buildDelta(long current, long previous) {
        long diff = current - previous;
        Double pct = previous == 0 ? null : Math.round((diff * 1000.0) / previous) / 10.0;
        return new DeltaDto(diff, pct);
    }

    private static String normalizeGranularity(String raw) {
        if (raw == null) return "DAY";
        return switch (raw.trim().toUpperCase()) {
            case "WEEK" -> "WEEK";
            case "MONTH" -> "MONTH";
            default -> "DAY";
        };
    }

    private static String normalizeGroup(String raw) {
        if (raw == null) return "ALL";
        return switch (raw.trim().toUpperCase()) {
            case "LE" -> "LE";
            case "QUAN" -> "QUAN";
            default -> "ALL";
        };
    }

    private static String mapOrderStatusToFe(String db) {
        return switch (db) {
            case "COMPLETED" -> "HOAN_THANH";
            case "CANCELLED" -> "HUY";
            default -> "NHAP";
        };
    }

    private long queryLong(String sql, Object... args) {
        Long value = jdbc.queryForObject(sql, Long.class, args);
        return value == null ? 0L : value;
    }

    /* -------------------------------- DTOs -------------------------------- */

    public record DashboardMetaDto(boolean simulated, Instant asOf) {
    }

    public record TrendValueDto(long amount, long previousAmount, Double changePercent) {
    }

    public record TodayOrdersDto(long total, long completed, long draft, long delivery, long counter) {
    }

    public record StockSummaryDto(long fullCylinders, long emptyShells, long belowMinimumCount) {
    }

    public record DebtSummaryDto(long customerCount, long overdueCount, long totalAmount) {
    }

    public record DashboardBucketDto(String label, long amount, long previousAmount) {
    }

    public record DashboardRevenueSeriesDto(List<DashboardBucketDto> buckets, String comparisonLabel, TrendValueDto latest) {
    }

    public record LowStockDto(UUID productId, String name, long stock, long minimum) {
    }

    public record DueDebtDto(UUID customerId, String customerName, String dueDate, long amount) {
    }

    public record BorrowedShellDto(UUID customerId, String customerName, long shellCount, String since) {
    }

    public record RecentOrderDto(UUID orderId, String code, String customerName, Instant createdAt, String status, long totalAmount) {
    }

    public record ManagementDashboardDto(
            DashboardMetaDto meta,
            TrendValueDto todayRevenue,
            TodayOrdersDto todayOrders,
            StockSummaryDto stock,
            DebtSummaryDto debts,
            Map<String, DashboardRevenueSeriesDto> revenue,
            List<LowStockDto> lowStock,
            List<DueDebtDto> dueDebts,
            List<BorrowedShellDto> borrowedShells,
            List<RecentOrderDto> recentOrders
    ) {
    }

    public record DateRangeDto(String from, String to) {
    }

    public record RevenueTotalsDto(long revenue, long orderCount, long cancelledOrders) {
    }

    public record DeltaDto(long amount, Double percent) {
    }

    public record RevenueBucketDto(String key, String label, String from, String to, long revenue, long previousRevenue, long orderCount) {
    }

    public record RevenueReportDto(
            DateRangeDto range, DateRangeDto previousRange, String granularity, String group,
            RevenueTotalsDto current, RevenueTotalsDto previous,
            DeltaDto revenueDelta, DeltaDto orderDelta,
            Map<String, Long> revenueByGroup,
            List<RevenueBucketDto> buckets,
            long shellSalesAmount, long storePayoutAmount, long cashCollectedAmount, long netCashFlow,
            Instant generatedAt, boolean isDemo
    ) {
    }

    public record InventoryReportRowDto(
            UUID productId, String name, String unit, boolean hasShell,
            long stockQty, Long emptyShellQty, long minStock, boolean belowMin, long shortfall
    ) {
    }

    public record InventoryReportDto(
            long totalFullContainers, long totalEmptyShells, long otherItemCount, long belowMinCount,
            List<InventoryReportRowDto> rows, Instant asOf, boolean isDemo
    ) {
    }

    public record DebtBucketDto(long amount, long customerCount) {
    }

    public record GroupDebtSummaryDto(long total, long overdue, long customerCount) {
    }

    public record DebtCustomerRowDto(
            UUID customerId, String code, String name, String group,
            long totalDebt, long overdueDebt, long dueTodayDebt, long notDueDebt, String earliestDueDate
    ) {
    }

    public record DebtReportDto(
            String group, long totalDebt,
            DebtBucketDto overdue, DebtBucketDto dueToday, DebtBucketDto notDue,
            Map<String, GroupDebtSummaryDto> byGroup,
            List<DebtCustomerRowDto> topCustomers,
            Instant asOf, boolean isDemo
    ) {
    }
}
