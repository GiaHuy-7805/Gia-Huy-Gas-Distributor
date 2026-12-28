package com.giahuygas.order;

import com.giahuygas.common.PageResponse;
import com.giahuygas.common.ResourceNotFoundException;
import com.giahuygas.setting.SettingService;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.sql.Date;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Service
public class InvoiceService {

    private final JdbcTemplate jdbc;
    private final SettingService settingService;

    public InvoiceService(JdbcTemplate jdbc, SettingService settingService) {
        this.jdbc = jdbc;
        this.settingService = settingService;
    }

    @Transactional(readOnly = true)
    public PageResponse<InvoiceSummaryDto> list(String q, LocalDate dateFrom, LocalDate dateTo, UUID sellerId,
                                                String sortBy, String sortDir, int page, int pageSize) {
        int safePage = Math.max(1, page);
        int safeSize = Math.min(Math.max(1, pageSize), 100);
        StringBuilder where = new StringBuilder(" WHERE inv.status = 'OFFICIAL'");
        List<Object> params = new ArrayList<>();

        if (q != null && !q.isBlank()) {
            where.append(" AND (LOWER(inv.invoice_number) LIKE ? OR LOWER(o.code) LIKE ? OR LOWER(c.name) LIKE ? OR c.phone LIKE ?)");
            String like = "%" + q.trim().toLowerCase() + "%";
            params.add(like);
            params.add(like);
            params.add(like);
            params.add("%" + q.trim() + "%");
        }
        if (dateFrom != null) {
            where.append(" AND (COALESCE(inv.issued_at, inv.created_at) AT TIME ZONE 'Asia/Ho_Chi_Minh')::date >= ?");
            params.add(Date.valueOf(dateFrom));
        }
        if (dateTo != null) {
            where.append(" AND (COALESCE(inv.issued_at, inv.created_at) AT TIME ZONE 'Asia/Ho_Chi_Minh')::date <= ?");
            params.add(Date.valueOf(dateTo));
        }
        if (sellerId != null) {
            where.append(" AND o.created_by = ?");
            params.add(sellerId);
        }

        Long total = jdbc.queryForObject("""
                SELECT COUNT(*)
                FROM invoices inv
                JOIN orders o ON o.id = inv.order_id
                JOIN customers c ON c.id = o.customer_id
                """ + where, Long.class, params.toArray());

        String orderCol = switch (sortBy == null ? "" : sortBy) {
            case "number" -> "inv.invoice_number";
            case "totalAmount" -> "o.total_amount";
            default -> "COALESCE(inv.issued_at, inv.created_at)";
        };
        String dir = "asc".equalsIgnoreCase(sortDir) ? "ASC" : "DESC";

        List<Object> qParams = new ArrayList<>(params);
        qParams.add(safeSize);
        qParams.add((safePage - 1) * safeSize);

        List<InvoiceSummaryDto> items = jdbc.query("""
                SELECT inv.id, inv.invoice_number, COALESCE(inv.issued_at, o.completed_at, inv.created_at) AS issued_at,
                       o.id AS order_id, o.code AS order_code, o.order_status, o.payment_status,
                       o.total_amount,
                       COALESCE((SELECT SUM(p.amount) FROM payments p WHERE p.order_id = o.id), 0) AS paid_amount,
                       COALESCE((SELECT STRING_AGG(DISTINCT p.method, ',') FROM payments p WHERE p.order_id = o.id), '') AS payment_methods,
                       COALESCE((SELECT r.amount_due - r.amount_paid FROM receivables r WHERE r.order_id = o.id), 0) AS debt_amount,
                       c.id AS customer_id, c.name AS customer_name, c.phone AS customer_phone, c.group_code,
                       u.id AS seller_id, u.full_name AS seller_name,
                       dp.id AS shipper_id, dp.full_name AS shipper_name
                FROM invoices inv
                JOIN orders o ON o.id = inv.order_id
                JOIN customers c ON c.id = o.customer_id
                JOIN users u ON u.id = o.created_by
                LEFT JOIN delivery_assignments da ON da.order_id = o.id AND da.unassigned_at IS NULL
                LEFT JOIN delivery_persons dp ON dp.id = da.delivery_person_id
                """ + where + " ORDER BY " + orderCol + " " + dir + " LIMIT ? OFFSET ?",
                (rs, rowNum) -> {
                    long paid = rs.getLong("paid_amount");
                    long debt = rs.getLong("debt_amount");
                    String rawMethods = rs.getString("payment_methods");
                    String methodSummary = formatPaymentMethodSummary(rawMethods, paid, debt);
                    return new InvoiceSummaryDto(
                            rs.getObject("id", UUID.class),
                            rs.getString("invoice_number"),
                            rs.getTimestamp("issued_at").toInstant(),
                            rs.getObject("order_id", UUID.class),
                            rs.getString("order_code"),
                            rs.getString("order_status"),
                            rs.getObject("customer_id", UUID.class),
                            rs.getString("customer_name"),
                            rs.getString("customer_phone"),
                            rs.getString("group_code"),
                            rs.getObject("seller_id", UUID.class),
                            rs.getString("seller_name"),
                            rs.getObject("shipper_id", UUID.class),
                            rs.getString("shipper_name"),
                            rs.getLong("total_amount"),
                            paid,
                            debt,
                            rs.getString("payment_status"),
                            methodSummary);
                },
                qParams.toArray());
        return new PageResponse<>(items, total == null ? 0 : total, safePage, safeSize);
    }

    @Transactional(readOnly = true)
    public InvoiceDetailDto getOfficial(UUID invoiceId) {
        List<InvoiceHeader> headers = loadInvoiceHeaders("WHERE inv.id = ? OR inv.order_id = ?", invoiceId, invoiceId);
        if (headers.isEmpty()) {
            throw new ResourceNotFoundException("Không tìm thấy hóa đơn");
        }
        InvoiceHeader h = headers.getFirst();
        StoreSnapshotDto store = loadStoreSnapshot(h.currentRevisionId());
        List<InvoiceLineDto> lines = loadOrderLines(h.orderId());
        List<InvoicePaymentDto> payments = loadPayments(h.orderId());
        long paid = payments.stream().mapToLong(InvoicePaymentDto::amount).sum();
        String rawMethods = payments.stream().map(InvoicePaymentDto::method).distinct().reduce((a, b) -> a + "," + b).orElse("");
        String methodSummary = formatPaymentMethodSummary(rawMethods, paid, h.debtAmount());
        return new InvoiceDetailDto(
                h.invoiceId(), h.invoiceNumber(), h.issuedAt(),
                h.orderId(), h.orderCode(), h.orderStatus(),
                h.customerId(), h.customerName(), h.customerPhone(), h.customerGroup(), h.customerAddress(),
                h.sellerId(), h.sellerName(), h.shipperId(), h.shipperName(),
                h.fulfillmentType(), h.deliveryAddress(),
                store, lines,
                h.goodsAmount(), 0L, h.goodsAmount(),
                h.shellChargeAmount(), -h.shellBuybackCreditAmount(), h.storePayoutAmount(),
                h.totalAmount(), paid, h.debtAmount(), h.paymentStatus(), methodSummary,
                payments, h.note(), h.cancelledAt());
    }

    @Transactional(readOnly = true)
    public ProvisionalInvoiceDto getProvisionalForOrder(UUID orderId) {
        List<InvoiceHeader> headers = loadInvoiceHeaders("WHERE o.id = ?", orderId);
        if (headers.isEmpty()) {
            throw new ResourceNotFoundException("Không tìm thấy hóa đơn tạm tính cho đơn hàng");
        }
        InvoiceHeader h = headers.getFirst();
        StoreSnapshotDto store = loadStoreSnapshot(h.currentRevisionId());
        List<InvoiceLineDto> lines = loadOrderLines(h.orderId());
        List<InvoicePaymentDto> payments = loadPayments(h.orderId());
        long paid = payments.stream().mapToLong(InvoicePaymentDto::amount).sum();
        Boolean hasPayConf = jdbc.queryForObject(
                "SELECT EXISTS(SELECT 1 FROM order_payment_confirmations WHERE order_id = ?)",
                Boolean.class, orderId);
        return new ProvisionalInvoiceDto(
                h.invoiceNumber(), h.orderId(), h.orderCode(), h.orderStatus(),
                h.orderCreatedAt(),
                h.customerId(), h.customerName(), h.customerPhone(), h.customerGroup(), h.customerAddress(),
                h.sellerId(), h.sellerName(), h.shipperId(), h.shipperName(),
                h.fulfillmentType(), h.deliveryAddress(),
                store, lines,
                h.goodsAmount(), 0L, h.goodsAmount(),
                h.shellChargeAmount(), -h.shellBuybackCreditAmount(), h.storePayoutAmount(),
                h.totalAmount(), Boolean.TRUE.equals(hasPayConf), paid, h.debtAmount(),
                payments, h.note());
    }

    private String formatPaymentMethodSummary(String rawMethods, long paid, long debt) {
        List<String> labels = new ArrayList<>();
        if (rawMethods != null && !rawMethods.isBlank()) {
            for (String m : rawMethods.split(",")) {
                String code = m.trim().toUpperCase();
                if (code.isEmpty()) continue;
                String label = switch (code) {
                    case "VIETQR", "BANK_TRANSFER", "CHUYEN_KHOAN" -> "Chuyển khoản VietQR";
                    case "CASH", "TIEN_MAT" -> "Tiền mặt";
                    default -> m.trim();
                };
                if (!labels.contains(label)) labels.add(label);
            }
        }
        if (labels.isEmpty() && paid > 0) {
            labels.add("Tiền mặt");
        }
        if (debt > 0) {
            labels.add("Ghi nợ");
        }
        return labels.isEmpty() ? "Tiền mặt" : String.join(" + ", labels);
    }

    private List<InvoiceHeader> loadInvoiceHeaders(String where, Object... params) {
        return jdbc.query("""
                SELECT inv.id AS invoice_id, inv.invoice_number, inv.current_revision_id,
                       COALESCE(inv.issued_at, o.completed_at, inv.created_at) AS issued_at,
                       o.id AS order_id, o.code AS order_code, o.order_status, o.payment_status,
                       o.fulfillment_type, o.delivery_address_snapshot, o.note,
                       o.goods_amount, o.shell_charge_amount, o.shell_buyback_credit_amount,
                       o.total_amount, o.store_payout_amount, o.created_at AS order_created_at, o.cancelled_at,
                       COALESCE((SELECT r.amount_due - r.amount_paid FROM receivables r WHERE r.order_id = o.id), 0) AS debt_amount,
                       c.id AS customer_id, c.name AS customer_name, c.phone AS customer_phone,
                       c.group_code, c.address AS customer_address,
                       u.id AS seller_id, u.full_name AS seller_name,
                       dp.id AS shipper_id, dp.full_name AS shipper_name
                FROM orders o
                JOIN invoices inv ON inv.order_id = o.id
                JOIN customers c ON c.id = o.customer_id
                JOIN users u ON u.id = o.created_by
                LEFT JOIN delivery_assignments da ON da.order_id = o.id AND da.unassigned_at IS NULL
                LEFT JOIN delivery_persons dp ON dp.id = da.delivery_person_id
                """ + " " + where,
                (rs, rowNum) -> new InvoiceHeader(
                        rs.getObject("invoice_id", UUID.class),
                        rs.getString("invoice_number"),
                        rs.getObject("current_revision_id", UUID.class),
                        rs.getTimestamp("issued_at").toInstant(),
                        rs.getObject("order_id", UUID.class),
                        rs.getString("order_code"),
                        rs.getString("order_status"),
                        rs.getString("payment_status"),
                        rs.getString("fulfillment_type"),
                        rs.getString("delivery_address_snapshot"),
                        rs.getString("note"),
                        rs.getLong("goods_amount"),
                        rs.getLong("shell_charge_amount"),
                        rs.getLong("shell_buyback_credit_amount"),
                        rs.getLong("total_amount"),
                        rs.getLong("store_payout_amount"),
                        rs.getLong("debt_amount"),
                        rs.getTimestamp("order_created_at").toInstant(),
                        rs.getTimestamp("cancelled_at") == null ? null : rs.getTimestamp("cancelled_at").toInstant(),
                        rs.getObject("customer_id", UUID.class),
                        rs.getString("customer_name"),
                        rs.getString("customer_phone"),
                        rs.getString("group_code"),
                        rs.getString("customer_address"),
                        rs.getObject("seller_id", UUID.class),
                        rs.getString("seller_name"),
                        rs.getObject("shipper_id", UUID.class),
                        rs.getString("shipper_name")),
                params);
    }

    private StoreSnapshotDto loadStoreSnapshot(UUID revisionId) {
        SettingService.StoreProfileDto live = settingService.getStoreProfile();
        if (revisionId == null) {
            return new StoreSnapshotDto(live.name(), live.address(), live.phone(), live.taxCode().isBlank() ? null : live.taxCode(), live.invoiceFooter());
        }
        List<StoreSnapshotDto> rows = jdbc.query("""
                SELECT store_name_snapshot, store_address_snapshot, COALESCE(store_phone_snapshot, '') AS phone,
                       store_tax_code_snapshot
                FROM invoice_revisions WHERE id = ?
                """,
                (rs, rowNum) -> new StoreSnapshotDto(
                        rs.getString("store_name_snapshot"),
                        rs.getString("store_address_snapshot"),
                        rs.getString("phone"),
                        rs.getString("store_tax_code_snapshot"),
                        live.invoiceFooter()),
                revisionId);
        return rows.isEmpty()
                ? new StoreSnapshotDto(live.name(), live.address(), live.phone(), live.taxCode().isBlank() ? null : live.taxCode(), live.invoiceFooter())
                : rows.getFirst();
    }

    private List<InvoiceLineDto> loadOrderLines(UUID orderId) {
        return jdbc.query("""
                SELECT oi.id, oi.product_id, oi.product_name_snapshot, pc.name AS category_name,
                       oi.quantity, oi.unit_price_snapshot, oi.goods_amount,
                       oi.has_shell_snapshot, oi.cylinder_weight_kg_snapshot,
                       oi.shell_quantity, oi.shell_unit_price_snapshot,
                       EXISTS (SELECT 1 FROM customer_product_prices cpp
                               WHERE cpp.customer_id = o.customer_id AND cpp.product_id = oi.product_id
                                 AND cpp.unit_price = oi.unit_price_snapshot) AS is_negotiated
                FROM order_items oi
                JOIN orders o ON o.id = oi.order_id
                JOIN products p ON p.id = oi.product_id
                JOIN product_categories pc ON pc.id = p.category_id
                WHERE oi.order_id = ?
                ORDER BY oi.created_at
                """,
                (rs, rowNum) -> {
                    BigDecimal w = rs.getBigDecimal("cylinder_weight_kg_snapshot");
                    long sup = rs.getLong("shell_unit_price_snapshot");
                    Long shellUnitPrice = rs.wasNull() ? null : sup;
                    return new InvoiceLineDto(
                            rs.getObject("id", UUID.class),
                            rs.getObject("product_id", UUID.class),
                            rs.getString("product_name_snapshot"),
                            rs.getString("category_name"),
                            rs.getLong("quantity"),
                            rs.getLong("unit_price_snapshot"),
                            rs.getBoolean("is_negotiated") ? "GIA_THOA_THUAN" : "GIA_MAC_DINH",
                            rs.getLong("goods_amount"),
                            rs.getBoolean("has_shell_snapshot"),
                            w == null ? null : w.intValue(),
                            rs.getLong("shell_quantity"),
                            shellUnitPrice);
                },
                orderId);
    }

    private List<InvoicePaymentDto> loadPayments(UUID orderId) {
        return jdbc.query("""
                SELECT id, received_at, amount, method FROM payments WHERE order_id = ? ORDER BY received_at ASC
                """,
                (rs, rowNum) -> new InvoicePaymentDto(
                        rs.getObject("id", UUID.class),
                        rs.getTimestamp("received_at").toInstant(),
                        rs.getLong("amount"),
                        "CASH".equalsIgnoreCase(rs.getString("method")) ? "Tiền mặt" : rs.getString("method")),
                orderId);
    }

    private record InvoiceHeader(
            UUID invoiceId, String invoiceNumber, UUID currentRevisionId, Instant issuedAt,
            UUID orderId, String orderCode, String orderStatus, String paymentStatus,
            String fulfillmentType, String deliveryAddress, String note,
            long goodsAmount, long shellChargeAmount, long shellBuybackCreditAmount,
            long totalAmount, long storePayoutAmount, long debtAmount,
            Instant orderCreatedAt, Instant cancelledAt,
            UUID customerId, String customerName, String customerPhone, String customerGroup, String customerAddress,
            UUID sellerId, String sellerName, UUID shipperId, String shipperName
    ) {
    }

    public record StoreSnapshotDto(String name, String address, String phone, String taxCode, String thankYouMessage) {
    }

    public record InvoiceLineDto(
            UUID id, UUID productId, String productName, String categoryName,
            long quantity, long unitPrice, String priceSource, long lineAmount,
            boolean hasShell, Integer cylinderWeightKg, long shellQuantity, Long shellUnitPrice
    ) {
    }

    public record InvoicePaymentDto(UUID id, Instant paidAt, long amount, String method) {
    }

    public record InvoiceSummaryDto(
            UUID id, String number, Instant issuedAt,
            UUID orderId, String orderCode, String orderStatus,
            UUID customerId, String customerName, String customerPhone, String customerGroup,
            UUID sellerId, String sellerName, UUID shipperId, String shipperName,
            long totalAmount, long paidAmount, long debtAmount, String paymentStatus, String paymentMethodSummary
    ) {
    }

    public record InvoiceDetailDto(
            UUID id, String number, Instant issuedAt,
            UUID orderId, String orderCode, String orderStatus,
            UUID customerId, String customerName, String customerPhone, String customerGroup, String customerAddress,
            UUID sellerId, String sellerName, UUID shipperId, String shipperName,
            String fulfillmentType, String deliveryAddress,
            StoreSnapshotDto store, List<InvoiceLineDto> lines,
            long subtotalAmount, long discountAmount, long goodsAmount,
            long shellChargeAmount, long shellAdjustmentAmount, long storePayoutAmount,
            long totalAmount, long paidAmount, long debtAmount, String paymentStatus, String paymentMethodSummary,
            List<InvoicePaymentDto> payments, String note, Instant orderCancelledAt
    ) {
    }

    public record ProvisionalInvoiceDto(
            String number, UUID orderId, String orderCode, String orderStatus,
            Instant preparedAt,
            UUID customerId, String customerName, String customerPhone, String customerGroup, String customerAddress,
            UUID sellerId, String sellerName, UUID shipperId, String shipperName,
            String fulfillmentType, String deliveryAddress,
            StoreSnapshotDto store, List<InvoiceLineDto> lines,
            long subtotalAmount, long discountAmount, long goodsAmount,
            long shellChargeAmount, long shellAdjustmentAmount, long storePayoutAmount,
            long totalAmount, boolean paymentConfirmed, long paidAmount, long debtAmount,
            List<InvoicePaymentDto> payments, String note
    ) {
    }
}
