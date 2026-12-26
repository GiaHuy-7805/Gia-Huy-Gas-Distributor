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

    /**
     * Bảng chốt giao nhận cuối ngày theo từng người giao hàng:
     * Tổng đơn giao, tiền mặt cần nộp lại két (đã trừ chi thu mua vỏ), công nợ phát sinh, và đối soát vỏ 12kg/45kg.
     */
    @Transactional(readOnly = true)
    public ShipperSettlementReportDto shipperSettlement(LocalDate targetDate) {
        LocalDate day = targetDate == null ? LocalDate.now(VN_ZONE) : targetDate;
        List<ShipperOrderRow> rawOrders = jdbc.query("""
                SELECT dp.id AS shipper_id, dp.full_name AS shipper_name, COALESCE(dp.phone, '') AS shipper_phone,
                       dp.is_active AS shipper_active,
                       o.id AS order_id, o.code AS order_code, o.order_status, o.total_amount, o.store_payout_amount,
                       c.name AS customer_name,
                       COALESCE((SELECT SUM(p.amount) FROM payments p WHERE p.order_id = o.id), 0) AS paid_amount,
                       COALESCE((SELECT r.amount_due - r.amount_paid FROM receivables r WHERE r.order_id = o.id), 0) AS debt_amount,
                       COALESCE((SELECT SUM(oi.quantity) FROM order_items oi WHERE oi.order_id = o.id AND oi.has_shell_snapshot = TRUE AND oi.cylinder_weight_kg_snapshot = 12), 0) AS deliv_12,
                       COALESCE((SELECT SUM(oi.quantity) FROM order_items oi WHERE oi.order_id = o.id AND oi.has_shell_snapshot = TRUE AND oi.cylinder_weight_kg_snapshot = 45), 0) AS deliv_45,
                       COALESCE((SELECT SUM(osr.quantity) FROM order_items oi JOIN order_shell_resolutions osr ON osr.order_item_id = oi.id WHERE oi.order_id = o.id AND oi.cylinder_weight_kg_snapshot = 12 AND osr.resolution_type IN ('COLLECTED','BUYBACK')), 0) AS ret_12,
                       COALESCE((SELECT SUM(osr.quantity) FROM order_items oi JOIN order_shell_resolutions osr ON osr.order_item_id = oi.id WHERE oi.order_id = o.id AND oi.cylinder_weight_kg_snapshot = 45 AND osr.resolution_type IN ('COLLECTED','BUYBACK')), 0) AS ret_45,
                       COALESCE((SELECT SUM(osr.quantity) FROM order_items oi JOIN order_shell_resolutions osr ON osr.order_item_id = oi.id WHERE oi.order_id = o.id AND oi.cylinder_weight_kg_snapshot = 12 AND osr.resolution_type = 'BORROWED'), 0) AS bor_12,
                       COALESCE((SELECT SUM(osr.quantity) FROM order_items oi JOIN order_shell_resolutions osr ON osr.order_item_id = oi.id WHERE oi.order_id = o.id AND oi.cylinder_weight_kg_snapshot = 45 AND osr.resolution_type = 'BORROWED'), 0) AS bor_45
                FROM orders o
                JOIN customers c ON c.id = o.customer_id
                JOIN delivery_assignments da ON da.order_id = o.id AND da.unassigned_at IS NULL
                JOIN delivery_persons dp ON dp.id = da.delivery_person_id
                WHERE o.order_status <> 'CANCELLED'
                  AND o.fulfillment_type = 'DELIVERY'
                  AND (o.created_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date = ?
                ORDER BY dp.full_name ASC, o.created_at DESC
                """,
                (rs, rowNum) -> new ShipperOrderRow(
                        rs.getObject("shipper_id", UUID.class),
                        rs.getString("shipper_name"),
                        rs.getString("shipper_phone"),
                        rs.getBoolean("shipper_active") ? "DANG_LAM" : "DA_NGHI",
                        rs.getObject("order_id", UUID.class),
                        rs.getString("order_code"),
                        rs.getString("customer_name"),
                        mapOrderStatusToFe(rs.getString("order_status")),
                        rs.getLong("total_amount"),
                        rs.getLong("paid_amount"),
                        rs.getLong("debt_amount"),
                        rs.getLong("store_payout_amount"),
                        rs.getLong("deliv_12"),
                        rs.getLong("deliv_45"),
                        rs.getLong("ret_12"),
                        rs.getLong("ret_45"),
                        rs.getLong("bor_12"),
                        rs.getLong("bor_45")),
                Date.valueOf(day));

        Map<UUID, List<ShipperOrderRow>> byShipper = new LinkedHashMap<>();
        for (ShipperOrderRow row : rawOrders) {
            byShipper.computeIfAbsent(row.shipperId(), k -> new ArrayList<>()).add(row);
        }

        List<ShipperSettlementRowDto> rows = new ArrayList<>();
        long sumOrders = 0, sumDrafts = 0, sumNetCash = 0, sumDebt = 0, sumRet12 = 0, sumRet45 = 0;

        for (List<ShipperOrderRow> group : byShipper.values()) {
            ShipperOrderRow first = group.getFirst();
            long totalOrders = group.size();
            long completed = group.stream().filter(o -> "HOAN_THANH".equals(o.status())).count();
            long drafts = group.stream().filter(o -> "NHAP".equals(o.status())).count();
            long totalAmt = group.stream().mapToLong(ShipperOrderRow::totalAmount).sum();
            long cashCollected = group.stream().mapToLong(ShipperOrderRow::paidAmount).sum();
            long debtCreated = group.stream().mapToLong(ShipperOrderRow::debtAmount).sum();
            long payoutTotal = group.stream().mapToLong(ShipperOrderRow::storePayoutAmount).sum();
            long netCash = cashCollected - payoutTotal;
            long deliv12 = group.stream().mapToLong(ShipperOrderRow::deliv12).sum();
            long deliv45 = group.stream().mapToLong(ShipperOrderRow::deliv45).sum();
            long ret12 = group.stream().mapToLong(ShipperOrderRow::ret12).sum();
            long ret45 = group.stream().mapToLong(ShipperOrderRow::ret45).sum();
            long bor12 = group.stream().mapToLong(ShipperOrderRow::bor12).sum();
            long bor45 = group.stream().mapToLong(ShipperOrderRow::bor45).sum();

            sumOrders += totalOrders;
            sumDrafts += drafts;
            sumNetCash += netCash;
            sumDebt += debtCreated;
            sumRet12 += ret12;
            sumRet45 += ret45;

            List<ShipperOrderSummaryDto> orders = group.stream()
                    .map(o -> new ShipperOrderSummaryDto(
                            o.orderId(), o.orderCode(), o.customerName(), o.status(),
                            o.totalAmount(), o.paidAmount(), o.debtAmount(), o.storePayoutAmount(),
                            o.ret12() + o.ret45(), o.bor12() + o.bor45()))
                    .toList();

            rows.add(new ShipperSettlementRowDto(
                    first.shipperId(), first.shipperName(), first.shipperPhone(), first.shipperStatus(),
                    totalOrders, completed, drafts, totalAmt, cashCollected, payoutTotal, netCash, debtCreated,
                    deliv12, deliv45, ret12, ret45, bor12, bor45, orders));
        }

        return new ShipperSettlementReportDto(
                day.toString(), sumOrders, sumDrafts, sumNetCash, sumDebt, sumRet12, sumRet45,
                rows, Instant.now(), false);
    }

    /**
     * Phân tích chu kỳ dùng gas của từng khách (LE / QUAN) dựa trên lịch sử đơn hoàn thành để gợi ý gọi lại chăm sóc.
     */
    @Transactional(readOnly = true)
    public RefillReminderReportDto refillReminders() {
        LocalDate today = LocalDate.now(VN_ZONE);
        List<RefillRawRow> raw = jdbc.query("""
                WITH gas_orders AS (
                    SELECT o.customer_id,
                           (o.completed_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date AS order_date,
                           o.id AS order_id,
                           oi.product_id,
                           oi.product_name_snapshot AS product_name,
                           oi.quantity,
                           ROW_NUMBER() OVER (PARTITION BY o.customer_id ORDER BY o.completed_at DESC) AS rn
                    FROM orders o
                    JOIN order_items oi ON oi.order_id = o.id
                    WHERE o.order_status = 'COMPLETED' AND oi.has_shell_snapshot = TRUE
                ),
                stats AS (
                    SELECT customer_id,
                           COUNT(DISTINCT order_id) AS gas_order_count,
                           MIN(order_date) AS first_date,
                           MAX(order_date) AS last_date
                    FROM gas_orders
                    GROUP BY customer_id
                )
                SELECT c.id AS customer_id, c.code, c.name, c.phone, c.address, c.group_code,
                       s.gas_order_count, s.first_date, s.last_date,
                       g.product_id, g.product_name, g.quantity
                FROM stats s
                JOIN customers c ON c.id = s.customer_id
                JOIN gas_orders g ON g.customer_id = s.customer_id AND g.rn = 1
                WHERE c.group_code IN ('LE', 'QUAN') AND c.is_active = TRUE
                """,
                (rs, rowNum) -> new RefillRawRow(
                        rs.getObject("customer_id", UUID.class),
                        rs.getString("code"),
                        rs.getString("name"),
                        rs.getString("phone"),
                        rs.getString("address"),
                        rs.getString("group_code"),
                        rs.getInt("gas_order_count"),
                        rs.getDate("first_date").toLocalDate(),
                        rs.getDate("last_date").toLocalDate(),
                        rs.getObject("product_id", UUID.class),
                        rs.getString("product_name"),
                        rs.getLong("quantity")));

        List<RefillReminderItemDto> items = new ArrayList<>();
        for (RefillRawRow r : raw) {
            int daysSince = (int) ChronoUnit.DAYS.between(r.lastDate(), today);
            int cycleDays;
            if (r.gasOrderCount() >= 2) {
                long span = Math.max(1, ChronoUnit.DAYS.between(r.firstDate(), r.lastDate()));
                int avg = (int) Math.round((double) span / (r.gasOrderCount() - 1));
                cycleDays = "QUAN".equals(r.group())
                        ? Math.max(3, Math.min(30, avg))
                        : Math.max(12, Math.min(45, avg));
            } else {
                cycleDays = "QUAN".equals(r.group()) ? 7 : 25;
            }
            int daysUntilDue = cycleDays - daysSince;
            String urgency = daysUntilDue < 0 ? "QUA_CHU_KY" : (daysUntilDue <= 5 ? "SAP_HET" : "BINH_THUONG");
            if (!"BINH_THUONG".equals(urgency)) {
                items.add(new RefillReminderItemDto(
                        r.customerId(), r.code(), r.name(), r.phone(), r.address(), r.group(),
                        r.lastProductId(), r.lastProductName(), r.lastQuantity(),
                        r.lastDate().toString(), r.gasOrderCount(), cycleDays, daysSince, daysUntilDue, urgency));
            }
        }
        items.sort(java.util.Comparator.comparingInt(RefillReminderItemDto::daysUntilDue));
        long overdueCount = items.stream().filter(i -> "QUA_CHU_KY".equals(i.urgency())).count();
        long dueSoonCount = items.stream().filter(i -> "SAP_HET".equals(i.urgency())).count();
        return new RefillReminderReportDto(items.size(), overdueCount, dueSoonCount, items, Instant.now(), false);
    }

    /**
     * Báo cáo tổng hợp tổng tiền đơn và năng suất chạy đơn theo từng nhân viên giao hàng trong kỳ
     * (tháng / quý / cả năm) để so sánh đóng góp và xét thưởng cuối năm.
     */
    @Transactional(readOnly = true)
    public ShipperPerformanceReportDto shipperPerformance(LocalDate from, LocalDate to) {
        LocalDate today = LocalDate.now(VN_ZONE);
        LocalDate end = to == null ? today : to;
        LocalDate start = from == null ? LocalDate.of(today.getYear(), 1, 1) : from;
        if (start.isAfter(end)) {
            LocalDate tmp = start;
            start = end;
            end = tmp;
        }

        List<ShipperPerformanceRawRow> raw = jdbc.query("""
                WITH scoped_orders AS (
                    SELECT da.delivery_person_id AS shipper_id,
                           o.id AS order_id,
                           (o.completed_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date AS completed_day,
                           o.total_amount,
                           o.goods_amount,
                           COALESCE((SELECT SUM(p.amount) FROM payments p WHERE p.order_id = o.id), 0) AS paid_amount,
                           COALESCE((SELECT SUM(oi.quantity) FROM order_items oi WHERE oi.order_id = o.id AND oi.has_shell_snapshot = TRUE AND oi.cylinder_weight_kg_snapshot = 12), 0) AS cyl_12,
                           COALESCE((SELECT SUM(oi.quantity) FROM order_items oi WHERE oi.order_id = o.id AND oi.has_shell_snapshot = TRUE AND oi.cylinder_weight_kg_snapshot = 45), 0) AS cyl_45,
                           COALESCE((SELECT SUM(oi.quantity) FROM order_items oi WHERE oi.order_id = o.id AND oi.has_shell_snapshot = FALSE), 0) AS other_qty
                    FROM orders o
                    JOIN delivery_assignments da ON da.order_id = o.id AND da.unassigned_at IS NULL
                    WHERE o.order_status = 'COMPLETED'
                      AND o.fulfillment_type = 'DELIVERY'
                      AND (o.completed_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date BETWEEN ? AND ?
                )
                SELECT dp.id AS shipper_id,
                       dp.full_name AS shipper_name,
                       COALESCE(dp.phone, '') AS shipper_phone,
                       dp.is_active AS shipper_active,
                       COUNT(so.order_id) AS completed_orders,
                       COUNT(DISTINCT so.completed_day) AS active_days,
                       COALESCE(SUM(so.total_amount), 0) AS total_order_amount,
                       COALESCE(SUM(so.goods_amount), 0) AS goods_revenue,
                       COALESCE(SUM(so.paid_amount), 0) AS cash_collected,
                       COALESCE(SUM(so.cyl_12), 0) AS cylinders_12,
                       COALESCE(SUM(so.cyl_45), 0) AS cylinders_45,
                       COALESCE(SUM(so.other_qty), 0) AS other_items_qty
                FROM delivery_persons dp
                LEFT JOIN scoped_orders so ON so.shipper_id = dp.id
                WHERE dp.is_active = TRUE OR so.order_id IS NOT NULL
                GROUP BY dp.id, dp.full_name, dp.phone, dp.is_active
                ORDER BY total_order_amount DESC, completed_orders DESC, dp.full_name ASC
                """,
                (rs, rowNum) -> new ShipperPerformanceRawRow(
                        rs.getObject("shipper_id", UUID.class),
                        rs.getString("shipper_name"),
                        rs.getString("shipper_phone"),
                        rs.getBoolean("shipper_active") ? "DANG_LAM" : "DA_NGHI",
                        rs.getLong("completed_orders"),
                        rs.getLong("active_days"),
                        rs.getLong("total_order_amount"),
                        rs.getLong("goods_revenue"),
                        rs.getLong("cash_collected"),
                        rs.getLong("cylinders_12"),
                        rs.getLong("cylinders_45"),
                        rs.getLong("other_items_qty")),
                Date.valueOf(start), Date.valueOf(end));

        long grandTotalOrderAmount = raw.stream().mapToLong(ShipperPerformanceRawRow::totalOrderAmount).sum();
        long grandGoodsRevenue = raw.stream().mapToLong(ShipperPerformanceRawRow::goodsRevenue).sum();
        long grandCompletedOrders = raw.stream().mapToLong(ShipperPerformanceRawRow::completedOrders).sum();
        long grandCyl12 = raw.stream().mapToLong(ShipperPerformanceRawRow::cylinders12).sum();
        long grandCyl45 = raw.stream().mapToLong(ShipperPerformanceRawRow::cylinders45).sum();
        long activeWithOrders = raw.stream().filter(r -> r.completedOrders() > 0).count();

        List<ShipperPerformanceRowDto> employees = new ArrayList<>();
        int rank = 1;
        for (ShipperPerformanceRawRow r : raw) {
            long totalCyl = r.cylinders12() + r.cylinders45();
            long avgOrder = r.completedOrders() > 0 ? Math.round((double) r.totalOrderAmount() / r.completedOrders()) : 0L;
            double sharePct = grandTotalOrderAmount > 0
                    ? Math.round(r.totalOrderAmount() * 1000.0 / grandTotalOrderAmount) / 10.0
                    : 0.0;
            employees.add(new ShipperPerformanceRowDto(
                    rank++,
                    r.shipperId(), r.shipperName(), r.shipperPhone(), r.shipperStatus(),
                    r.completedOrders(), r.activeDays(),
                    r.totalOrderAmount(), r.goodsRevenue(), r.cashCollected(),
                    avgOrder, sharePct,
                    r.cylinders12(), r.cylinders45(), totalCyl, r.otherItemsQty()));
        }

        ShipperPerformanceRowDto top = employees.stream()
                .filter(e -> e.completedOrders() > 0)
                .findFirst()
                .orElse(null);

        return new ShipperPerformanceReportDto(
                start.toString(), end.toString(),
                grandTotalOrderAmount, grandGoodsRevenue, grandCompletedOrders,
                grandCyl12, grandCyl45, activeWithOrders,
                top != null ? top.shipperName() : null,
                top != null ? top.totalOrderAmount() : 0L,
                employees, Instant.now(), false);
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

    private record ShipperOrderRow(
            UUID shipperId, String shipperName, String shipperPhone, String shipperStatus,
            UUID orderId, String orderCode, String customerName, String status,
            long totalAmount, long paidAmount, long debtAmount, long storePayoutAmount,
            long deliv12, long deliv45, long ret12, long ret45, long bor12, long bor45
    ) {
    }

    public record ShipperOrderSummaryDto(
            UUID orderId, String orderCode, String customerName, String status,
            long totalAmount, long paidAmount, long debtAmount, long storePayoutAmount,
            long shellsReturned, long shellsBorrowed
    ) {
    }

    public record ShipperSettlementRowDto(
            UUID shipperId, String shipperName, String shipperPhone, String shipperStatus,
            long totalOrders, long completedOrders, long draftOrders,
            long totalAmount, long cashCollected, long storePayoutTotal, long netCashToSubmit, long debtCreated,
            long shellsDelivered12, long shellsDelivered45,
            long shellsReturned12, long shellsReturned45,
            long shellsBorrowed12, long shellsBorrowed45,
            List<ShipperOrderSummaryDto> orders
    ) {
    }

    public record ShipperSettlementReportDto(
            String date, long totalOrders, long pendingDrafts, long totalNetCashToSubmit, long totalDebtCreated,
            long totalShellsReturned12, long totalShellsReturned45,
            List<ShipperSettlementRowDto> shippers, Instant asOf, boolean isDemo
    ) {
    }

    private record RefillRawRow(
            UUID customerId, String code, String name, String phone, String address, String group,
            int gasOrderCount, LocalDate firstDate, LocalDate lastDate,
            UUID lastProductId, String lastProductName, long lastQuantity
    ) {
    }

    public record RefillReminderItemDto(
            UUID customerId, String code, String name, String phone, String address, String group,
            UUID lastProductId, String lastProductName, long lastQuantity,
            String lastOrderDate, int gasOrderCount, int estimatedCycleDays,
            int daysSinceLastOrder, int daysUntilDue, String urgency
    ) {
    }

    public record RefillReminderReportDto(
            long totalCount, long overdueCount, long dueSoonCount,
            List<RefillReminderItemDto> items, Instant asOf, boolean isDemo
    ) {
    }

    private record ShipperPerformanceRawRow(
            UUID shipperId, String shipperName, String shipperPhone, String shipperStatus,
            long completedOrders, long activeDays,
            long totalOrderAmount, long goodsRevenue, long cashCollected,
            long cylinders12, long cylinders45, long otherItemsQty
    ) {
    }

    public record ShipperPerformanceRowDto(
            int rank,
            UUID shipperId, String shipperName, String shipperPhone, String shipperStatus,
            long completedOrders, long activeDays,
            long totalOrderAmount, long goodsRevenue, long cashCollected,
            long averageOrderAmount, double revenueSharePercent,
            long cylinders12, long cylinders45, long totalCylinders, long otherItemsQty
    ) {
    }

    public record ShipperPerformanceReportDto(
            String from, String to,
            long totalOrderAmount, long totalGoodsRevenue, long totalCompletedOrders,
            long totalCylinders12, long totalCylinders45, long activeEmployeeCount,
            String topPerformerName, long topPerformerAmount,
            List<ShipperPerformanceRowDto> employees,
            Instant asOf, boolean isDemo
    ) {
    }
}
