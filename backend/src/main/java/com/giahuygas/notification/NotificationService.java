package com.giahuygas.notification;

import com.giahuygas.common.ResourceNotFoundException;
import com.giahuygas.setting.SettingService;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.sql.Date;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.UUID;

@Service
public class NotificationService {

    private static final ZoneId VN_ZONE = ZoneId.of("Asia/Ho_Chi_Minh");

    private final JdbcTemplate jdbc;
    private final SettingService settingService;

    public NotificationService(JdbcTemplate jdbc, SettingService settingService) {
        this.jdbc = jdbc;
        this.settingService = settingService;
    }

    /** Đồng bộ thông báo nhắc nợ (trước hạn N ngày, đúng hạn, quá hạn) và tồn kho thấp, trả về kèm trạng thái đọc riêng theo user. */
    @Transactional
    public List<NotificationDto> listForUser(UUID userId) {
        LocalDate today = LocalDate.now(VN_ZONE);
        int reminderDays = settingService.getSystemParameters().debtReminderDays();
        syncDebtNotifications(today, reminderDays);
        syncLowStockNotifications();

        return jdbc.query("""
                SELECT n.id, n.type, n.reference_type, n.reference_id, n.milestone, n.message, n.created_at,
                       nr.read_at,
                       (SELECT r.customer_id FROM receivables r WHERE n.reference_type = 'RECEIVABLE' AND r.id = n.reference_id) AS customer_id
                FROM notifications n
                LEFT JOIN notification_reads nr ON nr.notification_id = n.id AND nr.user_id = ?
                ORDER BY n.created_at DESC
                LIMIT 100
                """,
                (rs, rowNum) -> {
                    String type = rs.getString("type");
                    String milestone = rs.getString("milestone");
                    String kind = resolveKind(type, milestone);
                    UUID customerId = rs.getObject("customer_id", UUID.class);
                    String link;
                    if ("LOW_STOCK".equals(type)) {
                        link = "/inventory";
                    } else if ("PAYMENT_QR".equals(type)) {
                        UUID orderRefId = rs.getObject("reference_id", UUID.class);
                        link = orderRefId != null ? "/orders/" + orderRefId : "/orders";
                    } else {
                        link = customerId != null ? "/customers?customer=" + customerId + "&tab=debts" : "/customers?tab=debts";
                    }
                    return new NotificationDto(
                            rs.getObject("id", UUID.class),
                            kind,
                            resolveTitle(kind),
                            rs.getString("message"),
                            rs.getTimestamp("created_at").toInstant(),
                            rs.getTimestamp("read_at") == null ? null : rs.getTimestamp("read_at").toInstant(),
                            link);
                },
                userId);
    }

    @Transactional
    public void markRead(UUID notificationId, UUID userId) {
        Boolean exists = jdbc.queryForObject("SELECT EXISTS(SELECT 1 FROM notifications WHERE id = ?)", Boolean.class, notificationId);
        if (!Boolean.TRUE.equals(exists)) {
            throw new ResourceNotFoundException("Không tìm thấy thông báo");
        }
        jdbc.update("""
                INSERT INTO notification_reads (notification_id, user_id, read_at)
                VALUES (?, ?, now()) ON CONFLICT (notification_id, user_id) DO NOTHING
                """, notificationId, userId);
    }

    @Transactional
    public void markAllRead(UUID userId) {
        jdbc.update("""
                INSERT INTO notification_reads (notification_id, user_id, read_at)
                SELECT n.id, ?, now() FROM notifications n
                ON CONFLICT (notification_id, user_id) DO NOTHING
                """, userId);
    }

    private void syncDebtNotifications(LocalDate today, int reminderDays) {
        // Xóa thông báo nợ cũ của những khoản đã tất toán xong
        jdbc.update("""
                DELETE FROM notifications n
                WHERE n.type = 'DEBT_DUE' AND n.reference_type = 'RECEIVABLE'
                  AND NOT EXISTS (
                      SELECT 1 FROM receivables r
                      WHERE r.id = n.reference_id AND r.amount_due > r.amount_paid
                  )
                """);

        LocalDate upcomingLimit = today.plusDays(reminderDays);
        jdbc.query("""
                SELECT r.id, c.name AS customer_name, o.code AS order_code,
                       (r.amount_due - r.amount_paid) AS remaining, r.due_date
                FROM receivables r
                JOIN customers c ON c.id = r.customer_id
                JOIN orders o ON o.id = r.order_id
                WHERE r.amount_due > r.amount_paid AND r.due_date <= ?
                """,
                rs -> {
                    UUID recId = rs.getObject("id", UUID.class);
                    String customerName = rs.getString("customer_name");
                    String orderCode = rs.getString("order_code");
                    String remainingStr = formatVnd(rs.getLong("remaining"));
                    LocalDate dueDate = rs.getDate("due_date").toLocalDate();
                    String milestone;
                    String msg;
                    if (dueDate.isBefore(today)) {
                        milestone = "OVERDUE";
                        msg = customerName + " còn nợ " + remainingStr + " (Đơn " + orderCode + "), đã quá hạn thanh toán (" + dueDate + ").";
                    } else if (dueDate.isEqual(today)) {
                        milestone = "DUE_TODAY";
                        msg = customerName + " có khoản nợ " + remainingStr + " (Đơn " + orderCode + ") đến hạn hôm nay.";
                    } else {
                        milestone = "UPCOMING";
                        msg = customerName + " có khoản nợ " + remainingStr + " (Đơn " + orderCode + ") sắp đến hạn (" + dueDate + ").";
                    }
                    jdbc.update("""
                            INSERT INTO notifications (type, reference_type, reference_id, milestone, message)
                            VALUES ('DEBT_DUE', 'RECEIVABLE', ?, ?, ?)
                            ON CONFLICT (type, reference_type, reference_id, milestone)
                            WHERE reference_type IS NOT NULL AND reference_id IS NOT NULL AND milestone IS NOT NULL
                            DO UPDATE SET message = EXCLUDED.message
                            """, recId, milestone, msg);
                },
                Date.valueOf(upcomingLimit));
    }

    private void syncLowStockNotifications() {
        // Xóa cảnh báo tồn kho cho mặt hàng đã nhập đủ trở lại
        jdbc.update("""
                DELETE FROM notifications n
                WHERE n.type = 'LOW_STOCK' AND n.reference_type = 'PRODUCT'
                  AND NOT EXISTS (
                      SELECT 1 FROM products p
                      JOIN product_categories c ON c.id = p.category_id
                      LEFT JOIN inventory_balances ib ON ib.warehouse_id = c.warehouse_id AND ib.product_id = p.id
                      WHERE p.id = n.reference_id AND p.is_active = TRUE
                        AND COALESCE(ib.full_quantity, 0) < c.min_stock_default
                  )
                """);

        jdbc.query("""
                SELECT p.id, p.name, b.name AS brand_name, p.unit,
                       COALESCE(ib.full_quantity, 0) AS qty, c.min_stock_default AS min_stock
                FROM products p
                JOIN product_categories c ON c.id = p.category_id
                JOIN brands b ON b.id = p.brand_id
                LEFT JOIN inventory_balances ib ON ib.warehouse_id = c.warehouse_id AND ib.product_id = p.id
                WHERE p.is_active = TRUE AND COALESCE(ib.full_quantity, 0) < c.min_stock_default
                """,
                rs -> {
                    UUID productId = rs.getObject("id", UUID.class);
                    String msg = rs.getString("name") + " · " + rs.getString("brand_name")
                            + " còn " + rs.getLong("qty") + " " + rs.getString("unit")
                            + ", thấp hơn mức tối thiểu " + rs.getLong("min_stock") + ".";
                    jdbc.update("""
                            INSERT INTO notifications (type, reference_type, reference_id, milestone, message)
                            VALUES ('LOW_STOCK', 'PRODUCT', ?, 'BELOW_MIN', ?)
                            ON CONFLICT (type, reference_type, reference_id, milestone)
                            WHERE reference_type IS NOT NULL AND reference_id IS NOT NULL AND milestone IS NOT NULL
                            DO UPDATE SET message = EXCLUDED.message
                            """, productId, msg);
                });
    }

    private static String formatVnd(long amount) {
        return String.format(java.util.Locale.forLanguageTag("vi-VN"), "%,dđ", amount);
    }

    private static String resolveKind(String type, String milestone) {
        if ("LOW_STOCK".equals(type)) return "LOW_STOCK";
        if ("PAYMENT_QR".equals(type)) return "PAYMENT_QR";
        if ("OVERDUE".equals(milestone)) return "DEBT_OVERDUE";
        if ("UPCOMING".equals(milestone)) return "DEBT_UPCOMING";
        return "DEBT_DUE";
    }

    private static String resolveTitle(String kind) {
        return switch (kind) {
            case "LOW_STOCK" -> "Tồn kho dưới mức tối thiểu";
            case "PAYMENT_QR" -> "Thanh toán chuyển khoản VietQR";
            case "DEBT_OVERDUE" -> "Nợ quá hạn thanh toán";
            case "DEBT_UPCOMING" -> "Nợ sắp đến hạn";
            default -> "Nợ đến hạn hôm nay";
        };
    }

    public record NotificationDto(UUID id, String kind, String title, String message, Instant createdAt, Instant readAt, String link) {
    }
}
