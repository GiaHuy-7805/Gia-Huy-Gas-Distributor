package com.giahuygas.customer;

import com.giahuygas.audit.AuditService;
import com.giahuygas.common.BusinessException;
import com.giahuygas.common.PageResponse;
import com.giahuygas.common.ResourceNotFoundException;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.sql.Date;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
public class CustomerService {

    private static final ZoneId VN_ZONE = ZoneId.of("Asia/Ho_Chi_Minh");

    private final JdbcTemplate jdbc;
    private final AuditService auditService;

    public CustomerService(JdbcTemplate jdbc, AuditService auditService) {
        this.jdbc = jdbc;
        this.auditService = auditService;
    }

    @Transactional(readOnly = true)
    public PageResponse<CustomerSummaryDto> list(String q, String group, String status, boolean hasDebt, boolean overdue,
                                                 boolean borrowingShell, int page, int pageSize) {
        int safePage = Math.max(1, page);
        int safeSize = Math.min(Math.max(1, pageSize), 100);
        LocalDate today = LocalDate.now(VN_ZONE);

        StringBuilder where = new StringBuilder(" WHERE 1=1");
        List<Object> params = new ArrayList<>();
        if (q != null && !q.isBlank()) {
            where.append(" AND (LOWER(c.name) LIKE ? OR LOWER(c.code) LIKE ? OR c.phone LIKE ?)");
            String like = "%" + q.trim().toLowerCase() + "%";
            params.add(like);
            params.add(like);
            params.add("%" + q.trim() + "%");
        }
        if (group != null && !group.isBlank() && !"ALL".equalsIgnoreCase(group)) {
            where.append(" AND c.group_code = ?");
            params.add(group.trim().toUpperCase());
        }
        if (status != null && !status.isBlank() && !"ALL".equalsIgnoreCase(status)) {
            String normalizedStatus = status.trim().toUpperCase();
            if ("HOAT_DONG".equals(normalizedStatus)) {
                where.append(" AND c.is_active = TRUE");
            } else if ("NGUNG".equals(normalizedStatus)) {
                where.append(" AND c.is_active = FALSE");
            }
        }
        if (hasDebt) {
            where.append(" AND EXISTS (SELECT 1 FROM receivables r WHERE r.customer_id = c.id AND r.amount_due > r.amount_paid)");
        }
        if (overdue) {
            where.append(" AND EXISTS (SELECT 1 FROM receivables r WHERE r.customer_id = c.id AND r.amount_due > r.amount_paid AND r.due_date < ?)");
            params.add(Date.valueOf(today));
        }
        if (borrowingShell) {
            where.append(" AND EXISTS (SELECT 1 FROM borrowed_shell_balances b WHERE b.customer_id = c.id AND b.quantity_outstanding > 0)");
        }

        Long total = jdbc.queryForObject("SELECT COUNT(*) FROM customers c" + where, Long.class, params.toArray());
        List<Object> qParams = new ArrayList<>();
        qParams.add(Date.valueOf(today));
        qParams.addAll(params);
        qParams.add(safeSize);
        qParams.add((safePage - 1) * safeSize);

        List<CustomerSummaryDto> items = jdbc.query("""
                SELECT c.id, c.code, c.name, c.phone, c.address, c.group_code, c.allow_debt, c.debt_mode, c.is_active,
                       c.concurrent_debt_threshold, c.consecutive_full_ontime_payments,
                       COALESCE((SELECT SUM(r.amount_due - r.amount_paid) FROM receivables r WHERE r.customer_id = c.id), 0) AS total_debt,
                       COALESCE((SELECT SUM(r.amount_due - r.amount_paid) FROM receivables r WHERE r.customer_id = c.id AND r.due_date < ?), 0) AS overdue_debt,
                       COALESCE((SELECT SUM(b.quantity_outstanding) FROM borrowed_shell_balances b WHERE b.customer_id = c.id), 0) AS shell_borrowed
                FROM customers c
                """ + where + " ORDER BY c.code LIMIT ? OFFSET ?",
                (rs, rowNum) -> new CustomerSummaryDto(
                        rs.getObject("id", UUID.class),
                        rs.getString("code"),
                        rs.getString("name"),
                        rs.getString("phone"),
                        rs.getString("address"),
                        rs.getString("group_code"),
                        rs.getBoolean("is_active") ? "HOAT_DONG" : "NGUNG",
                        rs.getBoolean("allow_debt"),
                        rs.getString("debt_mode"),
                        rs.getInt("concurrent_debt_threshold"),
                        rs.getInt("consecutive_full_ontime_payments"),
                        rs.getLong("total_debt"),
                        rs.getLong("overdue_debt"),
                        rs.getLong("shell_borrowed")),
                qParams.toArray());
        return new PageResponse<>(items, total == null ? 0 : total, safePage, safeSize);
    }

    @Transactional(readOnly = true)
    public CustomerDetailDto get(UUID id) {
        LocalDate today = LocalDate.now(VN_ZONE);
        List<CustomerSummaryDto> rows = jdbc.query("""
                SELECT c.id, c.code, c.name, c.phone, c.address, c.group_code, c.allow_debt, c.debt_mode, c.is_active,
                       c.concurrent_debt_threshold, c.consecutive_full_ontime_payments,
                       COALESCE((SELECT SUM(r.amount_due - r.amount_paid) FROM receivables r WHERE r.customer_id = c.id), 0) AS total_debt,
                       COALESCE((SELECT SUM(r.amount_due - r.amount_paid) FROM receivables r WHERE r.customer_id = c.id AND r.due_date < ?), 0) AS overdue_debt,
                       COALESCE((SELECT SUM(b.quantity_outstanding) FROM borrowed_shell_balances b WHERE b.customer_id = c.id), 0) AS shell_borrowed
                FROM customers c WHERE c.id = ?
                """,
                (rs, rowNum) -> new CustomerSummaryDto(
                        rs.getObject("id", UUID.class), rs.getString("code"), rs.getString("name"),
                        rs.getString("phone"), rs.getString("address"), rs.getString("group_code"),
                        rs.getBoolean("is_active") ? "HOAT_DONG" : "NGUNG",
                        rs.getBoolean("allow_debt"), rs.getString("debt_mode"),
                        rs.getInt("concurrent_debt_threshold"), rs.getInt("consecutive_full_ontime_payments"),
                        rs.getLong("total_debt"), rs.getLong("overdue_debt"), rs.getLong("shell_borrowed")),
                Date.valueOf(today), id);
        if (rows.isEmpty()) throw new ResourceNotFoundException("Không tìm thấy khách hàng");
        CustomerSummaryDto summary = rows.getFirst();

        List<AgreedPriceDto> agreedPrices = jdbc.query("""
                SELECT cpp.id, cpp.product_id, p.name AS product_name, p.unit, cpp.unit_price,
                       cpp.effective_from, cpp.effective_to, COALESCE(cpp.note, '') AS note,
                       cpp.created_at, u.full_name AS created_by
                FROM customer_product_prices cpp
                JOIN products p ON p.id = cpp.product_id
                JOIN users u ON u.id = cpp.created_by
                WHERE cpp.customer_id = ?
                ORDER BY cpp.effective_from DESC
                """,
                (rs, rowNum) -> new AgreedPriceDto(
                        rs.getObject("id", UUID.class),
                        rs.getObject("product_id", UUID.class),
                        rs.getString("product_name"),
                        rs.getString("unit"),
                        rs.getLong("unit_price"),
                        rs.getDate("effective_from").toLocalDate(),
                        rs.getDate("effective_to") == null ? null : rs.getDate("effective_to").toLocalDate(),
                        rs.getString("note"),
                        rs.getTimestamp("created_at").toInstant(),
                        rs.getString("created_by")),
                id);

        List<BorrowedShellBalanceDto> shells = jdbc.query("""
                SELECT cylinder_weight_kg, quantity_outstanding, updated_at
                FROM borrowed_shell_balances WHERE customer_id = ? AND quantity_outstanding > 0
                ORDER BY cylinder_weight_kg
                """,
                (rs, rowNum) -> new BorrowedShellBalanceDto(
                        rs.getBigDecimal("cylinder_weight_kg").intValue(),
                        rs.getLong("quantity_outstanding"),
                        rs.getTimestamp("updated_at").toInstant()),
                id);

        List<CustomerOrderDto> orders = jdbc.query("""
                SELECT o.id, o.code, o.created_at, o.order_status, o.fulfillment_type,
                       o.shell_charge_amount, o.shell_buyback_credit_amount, o.total_amount,
                       COALESCE((SELECT SUM(p.amount) FROM payments p WHERE p.order_id = o.id), 0) AS paid_amount,
                       COALESCE((SELECT r.amount_due - r.amount_paid FROM receivables r WHERE r.order_id = o.id), 0) AS debt_amount,
                       COALESCE((SELECT SUM(CASE WHEN oi.has_shell_snapshot THEN oi.quantity ELSE 0 END) FROM order_items oi WHERE oi.order_id = o.id), 0) AS shell_qty,
                       COALESCE((SELECT SUM(osr.quantity) FROM order_items oi JOIN order_shell_resolutions osr ON osr.order_item_id = oi.id WHERE oi.order_id = o.id AND osr.resolution_type = 'BORROWED'), 0) AS borrowed_qty,
                       COALESCE((SELECT SUM(osr.quantity) FROM order_items oi JOIN order_shell_resolutions osr ON osr.order_item_id = oi.id WHERE oi.order_id = o.id AND osr.resolution_type = 'COLLECTED'), 0) AS collected_qty
                FROM orders o
                WHERE o.customer_id = ? AND o.order_status <> 'CANCELLED'
                ORDER BY o.created_at DESC
                LIMIT 50
                """,
                (rs, rowNum) -> {
                    UUID oid = rs.getObject("id", UUID.class);
                    String st = rs.getString("order_status");
                    long sq = rs.getLong("shell_qty");
                    long bq = rs.getLong("borrowed_qty");
                    long cq = rs.getLong("collected_qty");
                    String shellStatus = sq == 0 ? null : ("DRAFT".equals(st) ? "CHUA_XAC_NHAN" : (bq > 0 ? "MUON_VO" : (cq > 0 ? "DA_THU" : "MUA_VO")));
                    List<CustomerOrderLineDto> lines = jdbc.query(
                            "SELECT product_name_snapshot, quantity, unit_price_snapshot FROM order_items WHERE order_id = ? ORDER BY created_at",
                            (lrs, lnum) -> new CustomerOrderLineDto(lrs.getString(1), lrs.getLong(2), lrs.getLong(3)),
                            oid);
                    return new CustomerOrderDto(
                            oid, rs.getString("code"), rs.getTimestamp("created_at").toInstant(),
                            "COMPLETED".equals(st) ? "HOAN_THANH" : ("CANCELLED".equals(st) ? "HUY" : "NHAP"),
                            shellStatus,
                            "DELIVERY".equals(rs.getString("fulfillment_type")) ? "GIAO_TAN_NOI" : "TAI_CUA_HANG",
                            lines,
                            rs.getLong("shell_charge_amount") - rs.getLong("shell_buyback_credit_amount"),
                            rs.getLong("total_amount"), rs.getLong("paid_amount"), rs.getLong("debt_amount"));
                },
                id);

        List<CustomerDebtDto> debts = jdbc.query("""
                SELECT r.id, o.code AS order_code, o.created_at, r.due_date, r.amount_due, r.amount_paid,
                       dc.cycle_start, dc.cycle_due_date
                FROM receivables r
                JOIN orders o ON o.id = r.order_id
                LEFT JOIN debt_cycles dc ON dc.id = r.debt_cycle_id
                WHERE r.customer_id = ?
                ORDER BY r.due_date ASC
                """,
                (rs, rowNum) -> {
                    long due = rs.getLong("amount_due");
                    long paid = rs.getLong("amount_paid");
                    Date cs = rs.getDate("cycle_start");
                    Date ce = rs.getDate("cycle_due_date");
                    String label = (cs != null && ce != null)
                            ? String.format("Kỳ %02d/%02d – %02d/%02d",
                                    cs.toLocalDate().getDayOfMonth(), cs.toLocalDate().getMonthValue(),
                                    ce.toLocalDate().getDayOfMonth(), ce.toLocalDate().getMonthValue())
                            : "Đơn " + rs.getString("order_code");
                    return new CustomerDebtDto(
                            rs.getObject("id", UUID.class),
                            label,
                            rs.getString("order_code"),
                            rs.getTimestamp("created_at").toInstant().atZone(VN_ZONE).toLocalDate().toString(),
                            rs.getDate("due_date").toLocalDate().toString(),
                            due, paid, Math.max(0, due - paid));
                },
                id);

        List<CustomerPaymentDto> payments = jdbc.query("""
                SELECT p.id, p.received_at, p.amount, p.method, COALESCE(o.code, 'Thu nợ') AS applied_to, u.full_name AS received_by
                FROM payments p
                JOIN users u ON u.id = p.received_by
                LEFT JOIN orders o ON o.id = p.order_id
                WHERE p.customer_id = ?
                ORDER BY p.received_at DESC
                LIMIT 50
                """,
                (rs, rowNum) -> new CustomerPaymentDto(
                        rs.getObject("id", UUID.class),
                        rs.getTimestamp("received_at").toInstant(),
                        rs.getLong("amount"),
                        "CASH".equalsIgnoreCase(rs.getString("method")) ? "Tiền mặt" : rs.getString("method"),
                        rs.getString("applied_to"),
                        rs.getString("received_by")),
                id);

        return new CustomerDetailDto(summary, agreedPrices, shells, orders, debts, payments);
    }

    @Transactional
    public CustomerDetailDto create(CustomerRequest req, UUID actorId) {
        String group = normalizeGroup(req.group());
        boolean allowDebt = !"VANG_LAI".equals(group) && (req.allowDebt() == null || req.allowDebt());
        String code = nextCustomerCode(group);
        UUID id = jdbc.queryForObject("""
                INSERT INTO customers (code, name, phone, address, group_code, allow_debt, debt_mode)
                VALUES (?, ?, ?, ?, ?, ?, 'TUNG_DON') RETURNING id
                """, UUID.class, code, req.name().trim(), req.phone().trim(), req.address().trim(), group, allowDebt);
        auditService.record(actorId, "CUSTOMER_CREATE", "customer", String.valueOf(id), null, Map.of("code", code, "group", group));
        return get(id);
    }

    @Transactional
    public CustomerDetailDto update(UUID id, CustomerRequest req, UUID actorId) {
        CustomerDetailDto current = get(id);
        String group = normalizeGroup(req.group());
        if ("VANG_LAI".equals(group) && (current.summary().totalDebt() > 0 || current.summary().shellBorrowedCount() > 0)) {
            throw new BusinessException(HttpStatus.CONFLICT, "CUSTOMER_HAS_OPEN_BALANCE",
                    "Không thể chuyển sang Khách vãng lai khi khách còn nợ tiền hoặc đang mượn vỏ");
        }
        boolean allowDebt = !"VANG_LAI".equals(group) && (req.allowDebt() == null ? current.summary().allowDebt() : req.allowDebt());
        String debtMode = "VANG_LAI".equals(group) ? "TUNG_DON" : current.summary().debtMode();
        jdbc.update("""
                UPDATE customers
                SET name = ?, phone = ?, address = ?, group_code = ?, allow_debt = ?, debt_mode = ?,
                    updated_at = now(), version = version + 1
                WHERE id = ?
                """, req.name().trim(), req.phone().trim(), req.address().trim(), group, allowDebt, debtMode, id);
        auditService.record(actorId, "CUSTOMER_UPDATE", "customer", id.toString(), current.summary(), req);
        return get(id);
    }

    @Transactional
    public CustomerDetailDto setStatus(UUID id, String status, UUID actorId) {
        CustomerDetailDto current = get(id);
        boolean active = !"NGUNG".equalsIgnoreCase(status == null ? "" : status.trim());
        jdbc.update("UPDATE customers SET is_active = ?, updated_at = now(), version = version + 1 WHERE id = ?", active, id);
        auditService.record(actorId, "CUSTOMER_UPDATE", "customer", id.toString(),
                Map.of("status", current.summary().status()), Map.of("status", active ? "HOAT_DONG" : "NGUNG"));
        return get(id);
    }

    @Transactional
    public CustomerDetailDto setDebtMode(UUID id, String debtMode, UUID actorId) {
        CustomerDetailDto current = get(id);
        String normalized = debtMode == null ? "" : debtMode.trim().toUpperCase();
        if (!"TUNG_DON".equals(normalized) && !"THEO_KY".equals(normalized)) {
            throw new BusinessException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", "Chế độ nợ chỉ nhận TUNG_DON hoặc THEO_KY");
        }
        if ("VANG_LAI".equals(current.summary().group()) && "THEO_KY".equals(normalized)) {
            throw new BusinessException("VANG_LAI_NO_CYCLE", "Khách vãng lai không được bật chế độ nợ theo kỳ");
        }
        jdbc.update("UPDATE customers SET debt_mode = ?, updated_at = now(), version = version + 1 WHERE id = ?", normalized, id);
        auditService.record(actorId, "CUSTOMER_DEBT_MODE", "customer", id.toString(),
                Map.of("debtMode", current.summary().debtMode()), Map.of("debtMode", normalized));
        return get(id);
    }

    @Transactional
    public CustomerDetailDto addAgreedPrice(UUID customerId, AgreedPriceRequest req, UUID actorId) {
        CustomerDetailDto current = get(customerId);
        if (!"QUAN".equals(current.summary().group())) {
            throw new BusinessException("AGREED_PRICE_NOT_ALLOWED", "Chỉ khách QUAN mới có giá thỏa thuận");
        }
        LocalDate today = LocalDate.now(VN_ZONE);
        if (req.effectiveFrom().isBefore(today)) {
            throw new BusinessException("PAST_EFFECTIVE_DATE", "Ngày bắt đầu hiệu lực không được ở quá khứ");
        }
        jdbc.update("""
                UPDATE customer_product_prices
                SET effective_to = ?
                WHERE customer_id = ? AND product_id = ? AND effective_to IS NULL AND effective_from < ?
                """, Date.valueOf(req.effectiveFrom()), customerId, req.productId(), Date.valueOf(req.effectiveFrom()));
        jdbc.update("""
                INSERT INTO customer_product_prices (customer_id, product_id, unit_price, effective_from, effective_to, created_by, note)
                VALUES (?, ?, ?, ?, ?, ?, ?)
                """, customerId, req.productId(), req.unitPrice(), Date.valueOf(req.effectiveFrom()),
                req.effectiveTo() == null ? null : Date.valueOf(req.effectiveTo()), actorId,
                req.note() == null || req.note().isBlank() ? null : req.note().trim());
        auditService.record(actorId, "CUSTOMER_AGREED_PRICE_ADD", "customer", customerId.toString(), null, req);
        return get(customerId);
    }

    @Transactional
    public CustomerDetailDto endAgreedPrice(UUID customerId, UUID priceId, LocalDate endDate, UUID actorId) {
        int updated = jdbc.update("""
                UPDATE customer_product_prices SET effective_to = ?
                WHERE id = ? AND customer_id = ? AND effective_from < ?
                """, Date.valueOf(endDate), priceId, customerId, Date.valueOf(endDate));
        if (updated == 0) {
            throw new BusinessException("INVALID_END_DATE", "Không tìm thấy mức giá hoặc ngày kết thúc phải sau ngày bắt đầu");
        }
        auditService.record(actorId, "CUSTOMER_AGREED_PRICE_END", "customer", customerId.toString(), null,
                Map.of("priceId", priceId, "endDate", endDate));
        return get(customerId);
    }

    private String nextCustomerCode(String group) {
        String prefix = switch (group) {
            case "LE" -> "KH00";
            case "QUAN" -> "KH01";
            default -> "KH02";
        };
        Long count = jdbc.queryForObject("SELECT COUNT(*) FROM customers WHERE group_code = ?", Long.class, group);
        long seq = (count == null ? 0L : count) + 1;
        String candidate = prefix + String.format("%02d", seq);
        while (Boolean.TRUE.equals(jdbc.queryForObject("SELECT EXISTS(SELECT 1 FROM customers WHERE code = ?)", Boolean.class, candidate))) {
            seq++;
            candidate = prefix + String.format("%02d", seq);
        }
        return candidate;
    }

    private static String normalizeGroup(String raw) {
        String g = raw == null ? "" : raw.trim().toUpperCase();
        if (!"LE".equals(g) && !"QUAN".equals(g) && !"VANG_LAI".equals(g)) {
            throw new BusinessException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", "Nhóm khách chỉ nhận LE, QUAN hoặc VANG_LAI");
        }
        return g;
    }

    public record CustomerSummaryDto(
            UUID id, String code, String name, String phone, String address, String group, String status,
            boolean allowDebt, String debtMode, int concurrentDebtThreshold, int consecutiveFullOntimePayments,
            long totalDebt, long overdueDebt, long shellBorrowedCount
    ) {
    }

    public record AgreedPriceDto(
            UUID id, UUID productId, String productName, String unit, long unitPrice,
            LocalDate effectiveFrom, LocalDate effectiveTo, String note, Instant createdAt, String createdBy
    ) {
    }

    public record BorrowedShellBalanceDto(int cylinderWeightKg, long quantityOutstanding, Instant updatedAt) {
    }

    public record CustomerOrderLineDto(String productName, long quantity, long unitPrice) {
    }

    public record CustomerOrderDto(
            UUID id, String code, Instant createdAt, String status, String shellStatus, String deliveryType,
            List<CustomerOrderLineDto> lines, long shellAmount, long total, long paid, long debt
    ) {
    }

    public record CustomerDebtDto(
            UUID id, String label, String orderCode, String orderDate, String dueDate,
            long amount, long paid, long remaining
    ) {
    }

    public record CustomerPaymentDto(UUID id, Instant paidAt, long amount, String method, String appliedTo, String receivedBy) {
    }

    public record CustomerDetailDto(
            CustomerSummaryDto summary,
            List<AgreedPriceDto> agreedPrices,
            List<BorrowedShellBalanceDto> borrowedShells,
            List<CustomerOrderDto> orders,
            List<CustomerDebtDto> debts,
            List<CustomerPaymentDto> payments
    ) {
    }

    public record CustomerRequest(
            @NotBlank @Size(max = 150) String name,
            @NotBlank @Size(max = 20) String phone,
            @NotBlank @Size(max = 255) String address,
            @NotBlank String group,
            Boolean allowDebt
    ) {
    }

    public record DebtModeRequest(@NotBlank String debtMode) {
    }

    public record CustomerStatusRequest(@NotBlank String status) {
    }

    public record AgreedPriceRequest(
            @NotNull UUID productId,
            @Min(1) long unitPrice,
            @NotNull LocalDate effectiveFrom,
            LocalDate effectiveTo,
            @Size(max = 255) String note
    ) {
    }

    public record EndPriceRequest(@NotNull LocalDate endDate) {
    }
}
