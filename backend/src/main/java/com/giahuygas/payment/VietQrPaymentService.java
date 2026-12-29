package com.giahuygas.payment;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.giahuygas.audit.AuditService;
import com.giahuygas.common.BusinessException;
import com.giahuygas.common.ResourceNotFoundException;
import com.giahuygas.order.OrderService;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.*;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Service
public class VietQrPaymentService {

    private static final Pattern ORDER_CODE_PATTERN =
            Pattern.compile("DH[-\\s]?(\\d{6})[-\\s]?(\\d{3,4})", Pattern.CASE_INSENSITIVE);

    private final JdbcTemplate jdbc;
    private final OrderService orderService;
    private final AuditService auditService;
    private final String envWebhookApiKey;

    public VietQrPaymentService(JdbcTemplate jdbc,
                                OrderService orderService,
                                AuditService auditService,
                                @Value("${app.vietqr.webhook-api-key:}") String envWebhookApiKey) {
        this.jdbc = jdbc;
        this.orderService = orderService;
        this.auditService = auditService;
        this.envWebhookApiKey = envWebhookApiKey == null ? "" : envWebhookApiKey.trim();
    }

    public VietQrSettingsDto getSettings() {
        return jdbc.queryForObject("""
                SELECT bank_code, bank_name, account_number, account_name, template, auto_confirm_enabled
                FROM vietqr_settings WHERE id = 1
                """, (rs, i) -> new VietQrSettingsDto(
                rs.getString("bank_code"),
                rs.getString("bank_name"),
                rs.getString("account_number"),
                rs.getString("account_name"),
                rs.getString("template"),
                rs.getBoolean("auto_confirm_enabled")));
    }

    @Transactional
    public VietQrSettingsDto updateSettings(VietQrSettingsDto req, UUID actorId) {
        if (req.bankCode() == null || req.bankCode().isBlank()
                || req.accountNumber() == null || req.accountNumber().isBlank()
                || req.accountName() == null || req.accountName().isBlank()) {
            throw new BusinessException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR",
                    "Mã ngân hàng, số tài khoản và tên chủ tài khoản là bắt buộc");
        }
        jdbc.update("""
                UPDATE vietqr_settings
                SET bank_code = ?, bank_name = ?, account_number = ?, account_name = ?,
                    template = ?, auto_confirm_enabled = ?, updated_at = now()
                WHERE id = 1
                """,
                req.bankCode().trim().toUpperCase(Locale.ROOT),
                req.bankName() == null || req.bankName().isBlank() ? req.bankCode().trim() : req.bankName().trim(),
                req.accountNumber().trim(),
                req.accountName().trim().toUpperCase(Locale.ROOT),
                req.template() == null || req.template().isBlank() ? "compact2" : req.template().trim(),
                req.autoConfirmEnabled());
        auditService.record(actorId, "VIETQR_SETTINGS_UPDATE", "vietqr_settings", "1", null,
                Map.of("bankCode", req.bankCode(), "accountNumber", req.accountNumber(), "autoConfirmEnabled", req.autoConfirmEnabled()));
        return getSettings();
    }

    public OrderVietQrDto getOrderQr(UUID orderId) {
        List<OrderRow> orders = jdbc.query("""
                SELECT o.id, o.code, o.order_status, o.payment_status, o.total_amount, c.name AS customer_name,
                       COALESCE((SELECT SUM(p.amount) FROM payments p WHERE p.order_id = o.id), 0) AS paid_amount
                FROM orders o
                JOIN customers c ON c.id = o.customer_id
                WHERE o.id = ?
                """, (rs, i) -> new OrderRow(
                rs.getObject("id", UUID.class),
                rs.getString("code"),
                rs.getString("order_status"),
                rs.getString("payment_status"),
                rs.getLong("total_amount"),
                rs.getLong("paid_amount"),
                rs.getString("customer_name")), orderId);
        if (orders.isEmpty()) throw new ResourceNotFoundException("Không tìm thấy đơn hàng");

        OrderRow order = orders.get(0);
        VietQrSettingsDto cfg = getSettings();
        long amountToPay = Math.max(0L, order.totalAmount() - order.paidAmount());
        String transferContent = "GH " + order.code();
        String qrUrl = buildVietQrUrl(cfg, amountToPay, transferContent);

        List<VietQrTxDto> txs = jdbc.query("""
                SELECT id, order_id, order_code, reference_code, transfer_amount, expected_amount,
                       transfer_content, status, is_demo, received_at
                FROM vietqr_transactions
                WHERE order_id = ?
                ORDER BY received_at DESC
                LIMIT 5
                """, (rs, i) -> new VietQrTxDto(
                rs.getObject("id", UUID.class),
                rs.getObject("order_id", UUID.class),
                rs.getString("order_code"),
                rs.getString("reference_code"),
                rs.getLong("transfer_amount"),
                rs.getLong("expected_amount"),
                rs.getString("transfer_content"),
                rs.getString("status"),
                rs.getBoolean("is_demo"),
                rs.getTimestamp("received_at").toInstant()), orderId);

        return new OrderVietQrDto(
                order.id(), order.code(), order.customerName(),
                order.orderStatus(), order.paymentStatus(),
                order.totalAmount(), order.paidAmount(), amountToPay,
                cfg.bankCode(), cfg.bankName(), cfg.accountNumber(), cfg.accountName(),
                transferContent, qrUrl, cfg.autoConfirmEnabled(),
                txs.isEmpty() ? null : txs.get(0));
    }

    @Transactional
    public WebhookResultDto handleExternalWebhook(String apiKeyHeader, VietQrWebhookPayload payload) {
        String dbKey = jdbc.queryForObject("SELECT webhook_api_key FROM vietqr_settings WHERE id = 1", String.class);
        String expectedKey = !envWebhookApiKey.isBlank() ? envWebhookApiKey : dbKey;
        if (expectedKey != null && !expectedKey.isBlank()) {
            String normalized = apiKeyHeader == null ? "" : apiKeyHeader.replaceFirst("(?i)^(Apikey|Bearer)\\s+", "").trim();
            if (!expectedKey.equals(normalized)) {
                throw new BusinessException(HttpStatus.UNAUTHORIZED, "INVALID_WEBHOOK_KEY", "API Key webhook không hợp lệ");
            }
        }
        if (payload.transferType() != null && "out".equalsIgnoreCase(payload.transferType().trim())) {
            return new WebhookResultDto("IGNORED_OUTGOING", null, payload.transferAmount(), payload.referenceCode(),
                    "Bỏ qua giao dịch tiền ra (transferType=out).");
        }
        String content = firstNonBlank(payload.content(), payload.description(), payload.code(), payload.orderCode());
        String explicitCode = normalizeOrderCode(firstNonBlank(payload.orderCode(), payload.code()));
        String ref = firstNonBlank(
                payload.referenceCode(),
                payload.id() != null ? "SEPAY-" + payload.id() : null,
                "MB-" + System.currentTimeMillis());
        long amount = payload.transferAmount();
        UUID systemActor = resolveSystemActorId();
        return processTransfer(null, explicitCode, content, amount, ref, false, systemActor);
    }

    @Transactional
    public WebhookResultDto simulatePayment(UUID orderId, Long customAmount, UUID actorId) {
        OrderVietQrDto qr = getOrderQr(orderId);
        long amount = customAmount != null && customAmount > 0 ? customAmount : qr.amountToPay();
        if (amount <= 0) {
            return new WebhookResultDto("ALREADY_PAID", qr.orderCode(), 0, null, "Đơn hàng này đã được thanh toán đầy đủ trước đó.");
        }
        String ref = "MB-DEMO-" + qr.orderCode().replaceAll("[^A-Z0-9]", "") + "-" + (System.currentTimeMillis() % 100000);
        return processTransfer(orderId, qr.orderCode(), qr.transferContent(), amount, ref, true, actorId);
    }

    private WebhookResultDto processTransfer(UUID directOrderId, String explicitOrderCode, String content,
                                             long transferAmount, String referenceCode, boolean isDemo, UUID actorId) {
        List<String> existing = jdbc.queryForList(
                "SELECT status FROM vietqr_transactions WHERE reference_code = ?", String.class, referenceCode);
        if (!existing.isEmpty()) {
            return new WebhookResultDto(existing.get(0), explicitOrderCode, transferAmount, referenceCode,
                    "Giao dịch " + referenceCode + " đã được ghi nhận trước đó.");
        }

        UUID orderId = directOrderId;
        String extractedCode = normalizeOrderCode(explicitOrderCode);
        if (orderId == null) {
            if (extractedCode == null || extractedCode.isBlank()) {
                extractedCode = normalizeOrderCode(content);
            }
            if (extractedCode != null && !extractedCode.isBlank()) {
                List<UUID> found = jdbc.queryForList("SELECT id FROM orders WHERE UPPER(code) = UPPER(?)", UUID.class, extractedCode.trim());
                if (!found.isEmpty()) orderId = found.get(0);
            }
        }

        VietQrSettingsDto cfg = getSettings();
        if (orderId == null) {
            recordTransaction(null, extractedCode, referenceCode, transferAmount, null, content, cfg, "UNMATCHED", isDemo);
            return new WebhookResultDto("UNMATCHED", extractedCode, transferAmount, referenceCode,
                    "Không tìm thấy đơn hàng khớp với nội dung chuyển khoản.");
        }

        OrderRow order = jdbc.queryForObject("""
                SELECT o.id, o.code, o.order_status, o.payment_status, o.total_amount, c.name AS customer_name,
                       COALESCE((SELECT SUM(p.amount) FROM payments p WHERE p.order_id = o.id), 0) AS paid_amount
                FROM orders o
                JOIN customers c ON c.id = o.customer_id
                WHERE o.id = ?
                """, (rs, i) -> new OrderRow(
                rs.getObject("id", UUID.class),
                rs.getString("code"),
                rs.getString("order_status"),
                rs.getString("payment_status"),
                rs.getLong("total_amount"),
                rs.getLong("paid_amount"),
                rs.getString("customer_name")), orderId);

        long expectedAmount = Math.max(0L, order.totalAmount() - order.paidAmount());
        if ("COMPLETED".equals(order.orderStatus()) && expectedAmount == 0) {
            recordTransaction(order.id(), order.code(), referenceCode, transferAmount, 0L, content, cfg, "ALREADY_PAID", isDemo);
            return new WebhookResultDto("ALREADY_PAID", order.code(), transferAmount, referenceCode,
                    "Đơn " + order.code() + " đã hoàn thành và thanh toán đủ trước đó.");
        }

        if (transferAmount < expectedAmount) {
            recordTransaction(order.id(), order.code(), referenceCode, transferAmount, expectedAmount, content, cfg, "UNDERPAID", isDemo);
            String msg = "Chuyển khoản VietQR cho đơn " + order.code() + " (" + order.customerName()
                    + ") mới nhận " + formatVnd(transferAmount) + " / cần " + formatVnd(expectedAmount)
                    + " (thiếu " + formatVnd(expectedAmount - transferAmount) + "). Vui lòng kiểm tra lại.";
            insertQrNotification(order.id(), referenceCode, msg);
            return new WebhookResultDto("UNDERPAID", order.code(), transferAmount, referenceCode, msg);
        }

        if ("DRAFT".equals(order.orderStatus()) && cfg.autoConfirmEnabled()) {
            long payApplied = order.totalAmount();
            OrderService.ConfirmOrderRequest confirmReq = new OrderService.ConfirmOrderRequest(
                    List.of(),
                    List.of(),
                    payApplied,
                    null,
                    false,
                    null,
                    false,
                    "Tự động xác nhận qua chuyển khoản VietQR (" + referenceCode + ")"
            );
            orderService.confirmOrder(order.id(), confirmReq, actorId);
            jdbc.update("""
                    UPDATE payments SET method = 'VIETQR'
                    WHERE id = (SELECT id FROM payments WHERE order_id = ? ORDER BY received_at DESC LIMIT 1)
                    """, order.id());
        } else if ("COMPLETED".equals(order.orderStatus()) && expectedAmount > 0) {
            UUID customerId = jdbc.queryForObject("SELECT customer_id FROM orders WHERE id = ?", UUID.class, order.id());
            long applied = Math.min(transferAmount, expectedAmount);
            jdbc.update("INSERT INTO payments (order_id, customer_id, amount, method, received_by) VALUES (?, ?, ?, 'VIETQR', ?)",
                    order.id(), customerId, applied, actorId);
            jdbc.update("""
                    UPDATE receivables
                    SET amount_paid = LEAST(amount_due, amount_paid + ?),
                        status = CASE WHEN amount_paid + ? >= amount_due THEN 'PAID' ELSE 'PARTIALLY_PAID' END
                    WHERE order_id = ?
                    """, applied, applied, order.id());
            jdbc.update("UPDATE orders SET payment_status = 'PAID', version = version + 1 WHERE id = ?", order.id());
        }

        recordTransaction(order.id(), order.code(), referenceCode, transferAmount, expectedAmount, content, cfg, "CONFIRMED", isDemo);
        String msg = "Đã nhận chuyển khoản VietQR " + formatVnd(transferAmount) + " cho đơn " + order.code()
                + " (" + order.customerName() + ") · Mã GD: " + referenceCode
                + ". Hệ thống đã tự động xác nhận hoàn thành đơn.";
        insertQrNotification(order.id(), referenceCode, msg);
        auditService.record(actorId, "VIETQR_AUTO_CONFIRM", "order", order.id().toString(), null,
                Map.of("orderCode", order.code(), "amount", transferAmount, "referenceCode", referenceCode, "isDemo", isDemo));

        return new WebhookResultDto("CONFIRMED", order.code(), transferAmount, referenceCode, msg);
    }

    private void recordTransaction(UUID orderId, String orderCode, String ref, long amount, Long expected,
                                   String content, VietQrSettingsDto cfg, String status, boolean isDemo) {
        jdbc.update("""
                INSERT INTO vietqr_transactions
                    (order_id, order_code, reference_code, transfer_amount, expected_amount, transfer_content, bank_code, account_number, status, is_demo)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """, orderId, orderCode, ref, amount, expected, content, cfg.bankCode(), cfg.accountNumber(), status, isDemo);
    }

    private void insertQrNotification(UUID orderId, String milestone, String message) {
        jdbc.update("""
                INSERT INTO notifications (type, reference_type, reference_id, milestone, message)
                VALUES ('PAYMENT_QR', 'ORDER', ?, ?, ?)
                ON CONFLICT (type, reference_type, reference_id, milestone)
                WHERE reference_type IS NOT NULL AND reference_id IS NOT NULL AND milestone IS NOT NULL
                DO UPDATE SET message = EXCLUDED.message
                """, orderId, milestone, message);
    }

    private UUID resolveSystemActorId() {
        return jdbc.queryForObject("SELECT id FROM users WHERE username = 'admin' LIMIT 1", UUID.class);
    }

    private static String normalizeOrderCode(String text) {
        if (text == null || text.isBlank()) return null;
        Matcher matcher = ORDER_CODE_PATTERN.matcher(text);
        if (matcher.find()) {
            return "DH-" + matcher.group(1) + "-" + matcher.group(2);
        }
        return null;
    }

    private static String firstNonBlank(String... values) {
        if (values == null) return "";
        for (String v : values) {
            if (v != null && !v.isBlank()) return v.trim();
        }
        return "";
    }

    private static String buildVietQrUrl(VietQrSettingsDto cfg, long amount, String addInfo) {
        String encodedInfo = URLEncoder.encode(addInfo, StandardCharsets.UTF_8).replace("+", "%20");
        String encodedName = URLEncoder.encode(cfg.accountName(), StandardCharsets.UTF_8).replace("+", "%20");
        return "https://img.vietqr.io/image/" + cfg.bankCode() + "-" + cfg.accountNumber() + "-" + cfg.template() + ".png"
                + "?amount=" + amount + "&addInfo=" + encodedInfo + "&accountName=" + encodedName;
    }

    private static String formatVnd(long amount) {
        return String.format(Locale.forLanguageTag("vi-VN"), "%,dđ", amount);
    }

    private record OrderRow(UUID id, String code, String orderStatus, String paymentStatus, long totalAmount, long paidAmount, String customerName) {}

    public record VietQrSettingsDto(String bankCode, String bankName, String accountNumber, String accountName, String template, boolean autoConfirmEnabled) {}
    public record VietQrTxDto(UUID id, UUID orderId, String orderCode, String referenceCode, long transferAmount, long expectedAmount, String transferContent, String status, boolean isDemo, Instant receivedAt) {}
    public record OrderVietQrDto(
            UUID orderId, String orderCode, String customerName, String orderStatus, String paymentStatus,
            long totalAmount, long paidAmount, long amountToPay,
            String bankCode, String bankName, String accountNumber, String accountName,
            String transferContent, String qrImageUrl, boolean autoConfirmEnabled, VietQrTxDto latestTransaction) {}
    @JsonIgnoreProperties(ignoreUnknown = true)
    public record VietQrWebhookPayload(
            Long id,
            String gateway,
            String accountNumber,
            String code,
            String orderCode,
            String content,
            String description,
            String transferType,
            long transferAmount,
            String referenceCode) {}
    public record SimulateRequest(Long amount) {}
    public record WebhookResultDto(String status, String orderCode, long transferAmount, String referenceCode, String message) {}
}
