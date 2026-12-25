package com.giahuygas.payment;

import com.giahuygas.audit.AuditService;
import com.giahuygas.common.BusinessException;
import com.giahuygas.common.PageResponse;
import com.giahuygas.common.ResourceNotFoundException;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
public class DebtService {

    private static final ZoneId VN_ZONE = ZoneId.of("Asia/Ho_Chi_Minh");

    private final JdbcTemplate jdbc;
    private final AuditService auditService;

    public DebtService(JdbcTemplate jdbc, AuditService auditService) {
        this.jdbc = jdbc;
        this.auditService = auditService;
    }

    @Transactional(readOnly = true)
    public PageResponse<ReceivableDto> list(String q, String group, String status, int page, int pageSize) {
        int safePage = Math.max(1, page);
        int safeSize = Math.min(Math.max(1, pageSize), 100);
        LocalDate today = LocalDate.now(VN_ZONE);

        StringBuilder where = new StringBuilder(" WHERE 1=1");
        List<Object> params = new ArrayList<>();
        if (q != null && !q.isBlank()) {
            where.append(" AND (LOWER(c.name) LIKE ? OR LOWER(c.code) LIKE ? OR LOWER(o.code) LIKE ?)");
            String like = "%" + q.trim().toLowerCase() + "%";
            params.add(like);
            params.add(like);
            params.add(like);
        }
        if (group != null && !group.isBlank() && !"ALL".equalsIgnoreCase(group)) {
            where.append(" AND c.group_code = ?");
            params.add(group.trim().toUpperCase());
        }
        if ("QUA_HAN".equalsIgnoreCase(status)) {
            where.append(" AND r.amount_due > r.amount_paid AND r.due_date < ?");
            params.add(java.sql.Date.valueOf(today));
        } else if ("DEN_HAN".equalsIgnoreCase(status)) {
            where.append(" AND r.amount_due > r.amount_paid AND r.due_date = ?");
            params.add(java.sql.Date.valueOf(today));
        } else if ("CHUA_DEN_HAN".equalsIgnoreCase(status)) {
            where.append(" AND r.amount_due > r.amount_paid AND r.due_date > ?");
            params.add(java.sql.Date.valueOf(today));
        } else if ("DA_THANH_TOAN".equalsIgnoreCase(status) || "PAID".equalsIgnoreCase(status)) {
            where.append(" AND r.amount_due = r.amount_paid");
        } else if ("ATTENTION".equalsIgnoreCase(status)) {
            where.append(" AND r.amount_due > r.amount_paid AND r.due_date <= ?");
            params.add(java.sql.Date.valueOf(today));
        }

        Long total = jdbc.queryForObject("""
                SELECT COUNT(*) FROM receivables r
                JOIN customers c ON c.id = r.customer_id
                JOIN orders o ON o.id = r.order_id
                """ + where, Long.class, params.toArray());
        List<Object> qParams = new ArrayList<>(params);
        qParams.add(safeSize);
        qParams.add((safePage - 1) * safeSize);

        List<ReceivableDto> items = jdbc.query("""
                SELECT r.id, r.order_id, o.code AS order_code, r.customer_id, c.code AS customer_code,
                       c.name AS customer_name, c.group_code, r.debt_cycle_id,
                       dc.cycle_start, dc.cycle_due_date,
                       r.amount_due, r.amount_paid,
                       r.due_date, r.over_limit_flag, r.over_concurrent_threshold_flag, r.created_at
                FROM receivables r
                JOIN customers c ON c.id = r.customer_id
                JOIN orders o ON o.id = r.order_id
                LEFT JOIN debt_cycles dc ON dc.id = r.debt_cycle_id
                """ + where + " ORDER BY r.due_date ASC, r.created_at ASC LIMIT ? OFFSET ?",
                (rs, rowNum) -> {
                    long due = rs.getLong("amount_due");
                    long paid = rs.getLong("amount_paid");
                    long rem = Math.max(0, due - paid);
                    LocalDate dueDate = rs.getDate("due_date").toLocalDate();
                    String derived = deriveStatus(rem, dueDate, today);
                    return new ReceivableDto(
                            rs.getObject("id", UUID.class),
                            rs.getObject("order_id", UUID.class),
                            rs.getString("order_code"),
                            rs.getObject("customer_id", UUID.class),
                            rs.getString("customer_code"),
                            rs.getString("customer_name"),
                            rs.getString("group_code"),
                            rs.getObject("debt_cycle_id", UUID.class),
                            rs.getDate("cycle_start") == null ? null : rs.getDate("cycle_start").toLocalDate(),
                            rs.getDate("cycle_due_date") == null ? null : rs.getDate("cycle_due_date").toLocalDate(),
                            due, paid, rem, derived, dueDate,
                            rs.getBoolean("over_limit_flag"),
                            rs.getBoolean("over_concurrent_threshold_flag"),
                            rs.getTimestamp("created_at").toInstant());
                },
                qParams.toArray());
        return new PageResponse<>(items, total == null ? 0 : total, safePage, safeSize);
    }

    @Transactional(readOnly = true)
    public DebtSummaryDto summary(String group, LocalDate collectedFrom, LocalDate collectedTo) {
        LocalDate today = LocalDate.now(VN_ZONE);
        PageResponse<ReceivableDto> all = list(null, group, null, 1, 1000);
        long totalOut = 0, dueToday = 0, overdue = 0;
        int outCount = 0, dueCount = 0, overCount = 0;
        for (ReceivableDto r : all.items()) {
            if (r.remaining() <= 0) continue;
            totalOut += r.remaining();
            outCount++;
            if ("DEN_HAN".equals(r.status())) {
                dueToday += r.remaining();
                dueCount++;
            } else if ("QUA_HAN".equals(r.status())) {
                overdue += r.remaining();
                overCount++;
            }
        }
        LocalDate from = collectedFrom == null ? today.withDayOfMonth(1) : collectedFrom;
        LocalDate to = collectedTo == null ? today : collectedTo;
        String normGroup = (group == null || group.isBlank() || "ALL".equalsIgnoreCase(group)) ? "ALL" : group.trim().toUpperCase();
        Map<String, Object> collected = jdbc.queryForMap("""
                SELECT COALESCE(SUM(pa.amount_allocated), 0) AS amt, COUNT(DISTINCT pa.payment_id) AS cnt
                FROM payment_allocations pa
                JOIN payments p ON p.id = pa.payment_id
                JOIN customers c ON c.id = p.customer_id
                WHERE (p.received_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date BETWEEN ? AND ?
                  AND (? = 'ALL' OR c.group_code = ?)
                """, java.sql.Date.valueOf(from), java.sql.Date.valueOf(to), normGroup, normGroup);
        long collectedAmt = ((Number) collected.get("amt")).longValue();
        int collectedCnt = ((Number) collected.get("cnt")).intValue();
        return new DebtSummaryDto(totalOut, outCount, dueToday, dueCount, overdue, overCount, collectedAmt, collectedCnt, today);
    }

    @Transactional(readOnly = true)
    public ReceivableDetailDto getDetail(UUID receivableId) {
        LocalDate today = LocalDate.now(VN_ZONE);
        List<ReceivableDto> found = jdbc.query("""
                SELECT r.id, r.order_id, o.code AS order_code, r.customer_id, c.code AS customer_code,
                       c.name AS customer_name, c.group_code, r.debt_cycle_id,
                       dc.cycle_start, dc.cycle_due_date,
                       r.amount_due, r.amount_paid,
                       r.due_date, r.over_limit_flag, r.over_concurrent_threshold_flag, r.created_at
                FROM receivables r
                JOIN customers c ON c.id = r.customer_id
                JOIN orders o ON o.id = r.order_id
                LEFT JOIN debt_cycles dc ON dc.id = r.debt_cycle_id
                WHERE r.id = ?
                """,
                (rs, rowNum) -> {
                    long due = rs.getLong("amount_due");
                    long paid = rs.getLong("amount_paid");
                    long rem = Math.max(0, due - paid);
                    LocalDate dueDate = rs.getDate("due_date").toLocalDate();
                    return new ReceivableDto(
                            rs.getObject("id", UUID.class), rs.getObject("order_id", UUID.class),
                            rs.getString("order_code"), rs.getObject("customer_id", UUID.class),
                            rs.getString("customer_code"), rs.getString("customer_name"),
                            rs.getString("group_code"), rs.getObject("debt_cycle_id", UUID.class),
                            rs.getDate("cycle_start") == null ? null : rs.getDate("cycle_start").toLocalDate(),
                            rs.getDate("cycle_due_date") == null ? null : rs.getDate("cycle_due_date").toLocalDate(),
                            due, paid, rem, deriveStatus(rem, dueDate, today), dueDate,
                            rs.getBoolean("over_limit_flag"), rs.getBoolean("over_concurrent_threshold_flag"),
                            rs.getTimestamp("created_at").toInstant());
                },
                receivableId);
        if (found.isEmpty()) throw new ResourceNotFoundException("Không tìm thấy khoản nợ");
        ReceivableDto r = found.getFirst();
        Map<String, Object> orderMeta = jdbc.queryForMap("""
                SELECT o.fulfillment_type, dp.full_name AS shipper_name
                FROM orders o
                LEFT JOIN delivery_assignments da ON da.order_id = o.id AND da.unassigned_at IS NULL
                LEFT JOIN delivery_persons dp ON dp.id = da.delivery_person_id
                WHERE o.id = ?
                """, r.orderId());
        String deliveryType = "DELIVERY".equals(orderMeta.get("fulfillment_type")) ? "GIAO_TAN_NOI" : "TAI_CUA_HANG";
        String shipperName = (String) orderMeta.get("shipper_name");
        List<DebtPaymentDto> payments = jdbc.query("""
                SELECT p.id, p.received_at, pa.amount_allocated, p.method, u.full_name AS actor_name
                FROM payment_allocations pa
                JOIN payments p ON p.id = pa.payment_id
                JOIN users u ON u.id = p.received_by
                WHERE pa.receivable_id = ?
                ORDER BY p.received_at DESC
                """,
                (rs, rowNum) -> new DebtPaymentDto(
                        rs.getObject("id", UUID.class),
                        rs.getTimestamp("received_at").toInstant(),
                        rs.getLong("amount_allocated"),
                        "CASH".equalsIgnoreCase(rs.getString("method")) ? "Tiền mặt" : rs.getString("method"),
                        rs.getString("actor_name")),
                receivableId);
        return new ReceivableDetailDto(r, deliveryType, shipperName, payments);
    }

    /** Thu nợ tiền mặt và phân bổ vào khoản phải thu; tự động cập nhật chuỗi trả đủ đúng hạn. */
    @Transactional
    public ReceivableDto recordPayment(UUID receivableId, RecordPaymentRequest req, UUID actorId) {
        List<ReceivableDto> found = jdbc.query("""
                SELECT r.id, r.order_id, o.code AS order_code, r.customer_id, c.code AS customer_code,
                       c.name AS customer_name, c.group_code, r.debt_cycle_id,
                       dc.cycle_start, dc.cycle_due_date,
                       r.amount_due, r.amount_paid,
                       r.due_date, r.over_limit_flag, r.over_concurrent_threshold_flag, r.created_at
                FROM receivables r
                JOIN customers c ON c.id = r.customer_id
                JOIN orders o ON o.id = r.order_id
                LEFT JOIN debt_cycles dc ON dc.id = r.debt_cycle_id
                WHERE r.id = ? FOR UPDATE OF r
                """,
                (rs, rowNum) -> {
                    long due = rs.getLong("amount_due");
                    long paid = rs.getLong("amount_paid");
                    LocalDate dueDate = rs.getDate("due_date").toLocalDate();
                    return new ReceivableDto(
                            rs.getObject("id", UUID.class), rs.getObject("order_id", UUID.class),
                            rs.getString("order_code"), rs.getObject("customer_id", UUID.class),
                            rs.getString("customer_code"), rs.getString("customer_name"),
                            rs.getString("group_code"), rs.getObject("debt_cycle_id", UUID.class),
                            rs.getDate("cycle_start") == null ? null : rs.getDate("cycle_start").toLocalDate(),
                            rs.getDate("cycle_due_date") == null ? null : rs.getDate("cycle_due_date").toLocalDate(),
                            due, paid, Math.max(0, due - paid),
                            deriveStatus(Math.max(0, due - paid), dueDate, LocalDate.now(VN_ZONE)),
                            dueDate, rs.getBoolean("over_limit_flag"),
                            rs.getBoolean("over_concurrent_threshold_flag"),
                            rs.getTimestamp("created_at").toInstant());
                },
                receivableId);
        if (found.isEmpty()) throw new ResourceNotFoundException("Không tìm thấy khoản nợ");
        ReceivableDto r = found.getFirst();
        if (r.remaining() <= 0) {
            throw new BusinessException("RECEIVABLE_ALREADY_PAID", "Khoản nợ này đã được tất toán");
        }
        if (req.amount() > r.remaining()) {
            throw new BusinessException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR",
                    "Số tiền thu không được vượt số còn nợ (" + r.remaining() + ")");
        }

        UUID paymentId = jdbc.queryForObject("""
                INSERT INTO payments (order_id, customer_id, amount, method, received_by)
                VALUES (?, ?, ?, 'CASH', ?) RETURNING id
                """, UUID.class, r.orderId(), r.customerId(), req.amount(), actorId);
        jdbc.update("""
                INSERT INTO payment_allocations (payment_id, receivable_id, amount_allocated)
                VALUES (?, ?, ?)
                """, paymentId, r.id(), req.amount());

        long nextPaid = r.amountPaid() + req.amount();
        long nextRem = r.amountDue() - nextPaid;
        String nextStatus = nextRem == 0 ? "PAID" : "PARTIALLY_PAID";
        jdbc.update("UPDATE receivables SET amount_paid = ?, status = ? WHERE id = ?", nextPaid, nextStatus, r.id());
        jdbc.update("UPDATE orders SET payment_status = ? WHERE id = ?", nextRem == 0 ? "PAID" : "PARTIALLY_PAID", r.orderId());

        // Cập nhật chuỗi thanh toán đúng hạn để tăng ngưỡng số đơn nợ đồng thời
        if (nextRem == 0) {
            LocalDate today = LocalDate.now(VN_ZONE);
            boolean onTime = !today.isAfter(r.dueDate());
            if (onTime) {
                jdbc.update("""
                        UPDATE customers
                        SET concurrent_debt_threshold = CASE WHEN consecutive_full_ontime_payments + 1 >= 2
                                                             THEN concurrent_debt_threshold + 1 ELSE concurrent_debt_threshold END,
                            consecutive_full_ontime_payments = CASE WHEN consecutive_full_ontime_payments + 1 >= 2
                                                                    THEN 0 ELSE consecutive_full_ontime_payments + 1 END,
                            updated_at = now(), version = version + 1
                        WHERE id = ?
                        """, r.customerId());
            } else {
                jdbc.update("UPDATE customers SET consecutive_full_ontime_payments = 0, updated_at = now(), version = version + 1 WHERE id = ?",
                        r.customerId());
            }
        }

        auditService.record(actorId, "DEBT_PAYMENT", "receivable", r.id().toString(),
                Map.of("amountPaid", r.amountPaid()), Map.of("amountPaid", nextPaid, "paymentId", paymentId));
        return list(r.orderCode(), null, null, 1, 10).items().stream()
                .filter(item -> item.id().equals(r.id())).findFirst().orElseThrow();
    }

    /** Sửa xác nhận tiền (giữ bản ghi cũ, tạo bản ghi mới bắt buộc ghi lý do; chỉ cho phép khi chưa thu nợ phân bổ). */
    @Transactional
    public void correctPaymentConfirmation(UUID orderId, CorrectPaymentRequest req, UUID actorId) {
        List<UUID> latestIds = jdbc.query("""
                SELECT id FROM order_payment_confirmations
                WHERE order_id = ? ORDER BY confirmed_at DESC LIMIT 1
                """, (rs, rowNum) -> rs.getObject("id", UUID.class), orderId);
        if (latestIds.isEmpty()) {
            throw new ResourceNotFoundException("Đơn hàng chưa có bản ghi xác nhận tiền");
        }
        Long allocatedCount = jdbc.queryForObject("""
                SELECT COUNT(*) FROM payment_allocations pa
                JOIN receivables r ON r.id = pa.receivable_id
                WHERE r.order_id = ?
                """, Long.class, orderId);
        if (allocatedCount != null && allocatedCount > 0) {
            throw new BusinessException(HttpStatus.CONFLICT, "DEBT_ALREADY_ALLOCATED",
                    "Không thể sửa xác nhận tiền vì đơn đã phát sinh giao dịch thu nợ phân bổ");
        }
        Long totalAmount = jdbc.queryForObject("SELECT total_amount FROM orders WHERE id = ?", Long.class, orderId);
        if (totalAmount == null || req.newCashReceivedAmount() > totalAmount) {
            throw new BusinessException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", "Số tiền mới vượt quá tổng đơn");
        }
        jdbc.update("""
                INSERT INTO order_payment_confirmations (order_id, cash_received_amount, confirmed_by, corrects_confirmation_id, reason)
                VALUES (?, ?, ?, ?, ?)
                """, orderId, req.newCashReceivedAmount(), actorId, latestIds.getFirst(), req.reason().trim());
        auditService.record(actorId, "PAYMENT_CONFIRMATION_CORRECT", "order", orderId.toString(), null, req);
    }

    private static String deriveStatus(long remaining, LocalDate dueDate, LocalDate today) {
        if (remaining <= 0) return "DA_THANH_TOAN";
        if (dueDate.isBefore(today)) return "QUA_HAN";
        if (dueDate.isEqual(today)) return "DEN_HAN";
        return "CHUA_DEN_HAN";
    }

    public record ReceivableDto(
            UUID id, UUID orderId, String orderCode, UUID customerId, String customerCode,
            String customerName, String group, UUID debtCycleId, LocalDate cycleStart, LocalDate cycleDueDate,
            long amountDue, long amountPaid, long remaining, String status, LocalDate dueDate,
            boolean overLimitFlag, boolean overConcurrentThresholdFlag, Instant createdAt
    ) {
    }

    public record DebtSummaryDto(
            long totalOutstandingAmount, int totalOutstandingCount,
            long dueTodayAmount, int dueTodayCount,
            long overdueAmount, int overdueCount,
            long collectedAmount, int collectedCount,
            LocalDate asOf
    ) {
    }

    public record DebtPaymentDto(UUID id, Instant paidAt, long amount, String method, String actorName) {
    }

    public record ReceivableDetailDto(ReceivableDto summary, String deliveryType, String shipperName, List<DebtPaymentDto> payments) {
    }

    public record RecordPaymentRequest(@Min(1) long amount, @Size(max = 255) String note) {
    }

    public record CorrectPaymentRequest(@Min(0) long newCashReceivedAmount, @NotBlank @Size(max = 255) String reason) {
    }
}
