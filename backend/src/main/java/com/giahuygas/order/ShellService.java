package com.giahuygas.order;

import com.giahuygas.common.PageResponse;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
public class ShellService {

    private final JdbcTemplate jdbc;

    public ShellService(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @Transactional(readOnly = true)
    public PageResponse<ShellDebtCustomerDto> listDebtCustomers(String q, String group, int page, int pageSize) {
        int safePage = Math.max(1, page);
        int safeSize = Math.min(Math.max(1, pageSize), 100);
        StringBuilder where = new StringBuilder(" WHERE b.quantity_outstanding > 0");
        List<Object> params = new ArrayList<>();

        if (q != null && !q.isBlank()) {
            where.append(" AND (LOWER(c.name) LIKE ? OR c.phone LIKE ? OR LOWER(c.code) LIKE ?)");
            String like = "%" + q.trim().toLowerCase() + "%";
            params.add(like);
            params.add("%" + q.trim() + "%");
            params.add(like);
        }
        if (group != null && !group.isBlank() && !"ALL".equalsIgnoreCase(group)) {
            where.append(" AND c.group_code = ?");
            params.add(group.trim().toUpperCase());
        }

        List<BalanceRow> rows = jdbc.query("""
                SELECT c.id AS customer_id, c.name AS customer_name, c.phone AS customer_phone, c.group_code,
                       b.cylinder_weight_kg, b.quantity_outstanding, b.updated_at,
                       (SELECT o.id FROM orders o
                        JOIN order_items oi ON oi.order_id = o.id
                        JOIN order_shell_resolutions osr ON osr.order_item_id = oi.id
                        WHERE o.customer_id = c.id AND osr.resolution_type = 'BORROWED'
                          AND oi.cylinder_weight_kg_snapshot = b.cylinder_weight_kg
                        ORDER BY osr.confirmed_at ASC LIMIT 1) AS order_id,
                       (SELECT o.code FROM orders o
                        JOIN order_items oi ON oi.order_id = o.id
                        JOIN order_shell_resolutions osr ON osr.order_item_id = oi.id
                        WHERE o.customer_id = c.id AND osr.resolution_type = 'BORROWED'
                          AND oi.cylinder_weight_kg_snapshot = b.cylinder_weight_kg
                        ORDER BY osr.confirmed_at ASC LIMIT 1) AS order_code,
                       (SELECT MIN(osr.confirmed_at) FROM orders o
                        JOIN order_items oi ON oi.order_id = o.id
                        JOIN order_shell_resolutions osr ON osr.order_item_id = oi.id
                        WHERE o.customer_id = c.id AND osr.resolution_type = 'BORROWED'
                          AND oi.cylinder_weight_kg_snapshot = b.cylinder_weight_kg) AS borrowed_at
                FROM borrowed_shell_balances b
                JOIN customers c ON c.id = b.customer_id
                """ + where + " ORDER BY b.updated_at ASC, c.name ASC",
                (rs, rowNum) -> new BalanceRow(
                        rs.getObject("customer_id", UUID.class),
                        rs.getString("customer_name"),
                        rs.getString("customer_phone"),
                        rs.getString("group_code"),
                        rs.getBigDecimal("cylinder_weight_kg").intValue(),
                        rs.getLong("quantity_outstanding"),
                        rs.getTimestamp("borrowed_at") != null ? rs.getTimestamp("borrowed_at").toInstant() : rs.getTimestamp("updated_at").toInstant(),
                        rs.getObject("order_id", UUID.class),
                        rs.getString("order_code")),
                params.toArray());

        Map<UUID, List<BalanceRow>> byCustomer = new LinkedHashMap<>();
        for (BalanceRow r : rows) {
            byCustomer.computeIfAbsent(r.customerId(), k -> new ArrayList<>()).add(r);
        }

        List<ShellDebtCustomerDto> all = new ArrayList<>();
        for (Map.Entry<UUID, List<BalanceRow>> entry : byCustomer.entrySet()) {
            List<BalanceRow> list = entry.getValue();
            BalanceRow first = list.getFirst();
            long totalOutstanding = list.stream().mapToLong(BalanceRow::outstanding).sum();
            Instant oldest = list.stream().map(BalanceRow::borrowedAt).min(Instant::compareTo).orElse(first.borrowedAt());
            List<ShellDebtItemDto> debts = list.stream().map(r -> new ShellDebtItemDto(
                    r.customerId() + "-" + r.weightKg(),
                    r.weightKg() == 45 ? "LON" : "NHO",
                    r.weightKg() == 45 ? "Vỏ bình gas 45kg" : "Vỏ bình gas 12kg",
                    r.outstanding(),
                    0L,
                    r.outstanding(),
                    r.borrowedAt(),
                    r.orderId(),
                    r.orderCode() != null ? r.orderCode() : "DK-" + r.weightKg() + "KG"
            )).toList();
            all.add(new ShellDebtCustomerDto(
                    first.customerId(), first.customerName(), first.customerPhone(), first.customerGroup(),
                    totalOutstanding, oldest, debts));
        }

        int start = Math.min((safePage - 1) * safeSize, all.size());
        int end = Math.min(start + safeSize, all.size());
        return new PageResponse<>(all.subList(start, end), all.size(), safePage, safeSize);
    }

    private record BalanceRow(UUID customerId, String customerName, String customerPhone, String customerGroup,
                              int weightKg, long outstanding, Instant borrowedAt, UUID orderId, String orderCode) {
    }

    public record ShellDebtItemDto(
            String id, String cylinderType, String productName,
            long quantity, long returnedQuantity, long outstandingQuantity,
            Instant borrowedAt, UUID orderId, String orderCode
    ) {
    }

    public record ShellDebtCustomerDto(
            UUID customerId, String customerName, String customerPhone, String customerGroup,
            long outstandingQuantity, Instant oldestBorrowedAt, List<ShellDebtItemDto> debts
    ) {
    }

    public record DepositPageDto(
            List<Object> items, long total, int page, int pageSize, long holdingCount, long holdingAmount
    ) {
    }
}
