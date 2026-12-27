package com.giahuygas.order;

import com.giahuygas.audit.AuditService;
import com.giahuygas.common.BusinessException;
import com.giahuygas.common.PageResponse;
import com.giahuygas.common.ResourceNotFoundException;
import com.giahuygas.inventory.InventoryService;
import com.giahuygas.setting.SettingService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.sql.Date;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
public class OrderService {

    private static final ZoneId VN_ZONE = ZoneId.of("Asia/Ho_Chi_Minh");
    private static final DateTimeFormatter INV_DATE_FMT = DateTimeFormatter.ofPattern("yyyyMMdd");
    private static final DateTimeFormatter CODE_DATE_FMT = DateTimeFormatter.ofPattern("yyMMdd");

    private final JdbcTemplate jdbc;
    private final InventoryService inventoryService;
    private final SettingService settingService;
    private final AuditService auditService;

    public OrderService(JdbcTemplate jdbc,
                        InventoryService inventoryService,
                        SettingService settingService,
                        AuditService auditService) {
        this.jdbc = jdbc;
        this.inventoryService = inventoryService;
        this.settingService = settingService;
        this.auditService = auditService;
    }

    @Transactional(readOnly = true)
    public PageResponse<OrderSummaryDto> list(String q, String status, String paymentStatus, String shellStatus,
                                              UUID sellerId, UUID shipperId, LocalDate dateFrom, LocalDate dateTo,
                                              String sortBy, String sortDir, boolean isAdmin,
                                              int page, int pageSize) {
        int safePage = Math.max(1, page);
        int safeSize = Math.min(Math.max(1, pageSize), 100);
        StringBuilder where = new StringBuilder(" WHERE 1=1");
        List<Object> params = new ArrayList<>();

        if ("CANCELLED".equalsIgnoreCase(status) || "HUY".equalsIgnoreCase(status)) {
            if (!isAdmin) return new PageResponse<>(List.of(), 0, safePage, safeSize);
            where.append(" AND o.order_status = 'CANCELLED'");
        } else if (status != null && !status.isBlank()) {
            where.append(" AND o.order_status = ?");
            params.add(mapStatusFilter(status));
        } else {
            where.append(" AND o.order_status <> 'CANCELLED'");
        }

        if (paymentStatus != null && !paymentStatus.isBlank()) {
            where.append(" AND o.payment_status = ?");
            params.add(mapPaymentFilter(paymentStatus));
        }
        if (sellerId != null) {
            where.append(" AND o.created_by = ?");
            params.add(sellerId);
        }
        if (shipperId != null) {
            where.append(" AND da.delivery_person_id = ?");
            params.add(shipperId);
        }
        if (q != null && !q.isBlank()) {
            where.append(" AND (LOWER(o.code) LIKE ? OR LOWER(c.name) LIKE ? OR c.phone LIKE ?)");
            String like = "%" + q.trim().toLowerCase() + "%";
            params.add(like);
            params.add(like);
            params.add("%" + q.trim() + "%");
        }
        if (dateFrom != null) {
            where.append(" AND (o.created_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date >= ?");
            params.add(Date.valueOf(dateFrom));
        }
        if (dateTo != null) {
            where.append(" AND (o.created_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date <= ?");
            params.add(Date.valueOf(dateTo));
        }
        if (shellStatus != null && !shellStatus.isBlank()) {
            String st = shellStatus.trim().toUpperCase();
            switch (st) {
                case "CHUA_XAC_NHAN" -> where.append(" AND o.order_status = 'DRAFT' AND EXISTS (SELECT 1 FROM order_items oi2 WHERE oi2.order_id = o.id AND oi2.has_shell_snapshot = TRUE)");
                case "MUON_VO" -> where.append(" AND EXISTS (SELECT 1 FROM order_items oi2 JOIN order_shell_resolutions osr2 ON osr2.order_item_id = oi2.id WHERE oi2.order_id = o.id AND osr2.resolution_type = 'BORROWED')");
                case "DA_THU" -> where.append(" AND EXISTS (SELECT 1 FROM order_items oi2 JOIN order_shell_resolutions osr2 ON osr2.order_item_id = oi2.id WHERE oi2.order_id = o.id AND osr2.resolution_type = 'COLLECTED') AND NOT EXISTS (SELECT 1 FROM order_items oi3 JOIN order_shell_resolutions osr3 ON osr3.order_item_id = oi3.id WHERE oi3.order_id = o.id AND osr3.resolution_type = 'BORROWED')");
                case "MUA_VO" -> where.append(" AND o.order_status = 'COMPLETED' AND EXISTS (SELECT 1 FROM order_items oi2 WHERE oi2.order_id = o.id AND oi2.has_shell_snapshot = TRUE) AND NOT EXISTS (SELECT 1 FROM order_items oi3 JOIN order_shell_resolutions osr3 ON osr3.order_item_id = oi3.id WHERE oi3.order_id = o.id AND osr3.resolution_type IN ('BORROWED','COLLECTED'))");
                default -> {}
            }
        }

        Long total = jdbc.queryForObject("""
                SELECT COUNT(*) FROM orders o
                JOIN customers c ON c.id = o.customer_id
                LEFT JOIN delivery_assignments da ON da.order_id = o.id AND da.unassigned_at IS NULL
                """ + where, Long.class, params.toArray());

        String orderCol = switch (sortBy == null ? "" : sortBy) {
            case "code" -> "o.code";
            case "customer" -> "c.name";
            case "totalAmount" -> "o.total_amount";
            case "paidAmount" -> "paid_amount";
            case "debtAmount" -> "debt_amount";
            default -> "o.created_at";
        };
        String dir = "asc".equalsIgnoreCase(sortDir) ? "ASC" : "DESC";

        List<Object> qParams = new ArrayList<>(params);
        qParams.add(safeSize);
        qParams.add((safePage - 1) * safeSize);

        List<OrderSummaryDto> items = jdbc.query(ORDER_SUMMARY_SELECT + where + " ORDER BY " + orderCol + " " + dir + " LIMIT ? OFFSET ?",
                ORDER_SUMMARY_ROW_MAPPER, qParams.toArray());
        return new PageResponse<>(items, total == null ? 0 : total, safePage, safeSize);
    }

    private static final String ORDER_SUMMARY_SELECT = """
            SELECT o.id, o.code, o.created_at, o.order_status, o.payment_status, o.fulfillment_type,
                   o.goods_amount, o.shell_charge_amount, o.shell_buyback_credit_amount, o.total_amount,
                   o.store_payout_amount, o.store_payout_confirmed_at, o.parent_order_id,
                   c.id AS customer_id, c.name AS customer_name, c.phone AS customer_phone, c.group_code,
                   u.id AS seller_id, u.full_name AS seller_name,
                   dp.id AS shipper_id, dp.full_name AS shipper_name,
                   inv.id AS invoice_id, inv.invoice_number, inv.issued_at AS invoice_issued_at,
                   pinv.invoice_number AS parent_invoice_number,
                   COALESCE((SELECT string_agg(oi.product_name_snapshot || ' ×' || oi.quantity, ', ' ORDER BY oi.created_at)
                             FROM order_items oi WHERE oi.order_id = o.id), '') AS items_summary,
                   COALESCE((SELECT SUM(CASE WHEN oi.has_shell_snapshot THEN oi.quantity ELSE 0 END)
                             FROM order_items oi WHERE oi.order_id = o.id), 0) AS shell_quantity,
                   COALESCE((SELECT SUM(osr.quantity) FROM order_items oi
                             JOIN order_shell_resolutions osr ON osr.order_item_id = oi.id
                             WHERE oi.order_id = o.id AND osr.resolution_type = 'BORROWED'), 0) AS borrowed_qty,
                   COALESCE((SELECT SUM(osr.quantity) FROM order_items oi
                             JOIN order_shell_resolutions osr ON osr.order_item_id = oi.id
                             WHERE oi.order_id = o.id AND osr.resolution_type = 'COLLECTED'), 0) AS collected_qty,
                   (SELECT MAX(opc.confirmed_at) FROM order_payment_confirmations opc WHERE opc.order_id = o.id) AS payment_confirmed_at,
                   COALESCE((SELECT SUM(p.amount) FROM payments p WHERE p.order_id = o.id), 0) AS paid_amount,
                   COALESCE((SELECT r.amount_due - r.amount_paid FROM receivables r WHERE r.order_id = o.id), 0) AS debt_amount
            FROM orders o
            JOIN customers c ON c.id = o.customer_id
            JOIN users u ON u.id = o.created_by
            LEFT JOIN delivery_assignments da ON da.order_id = o.id AND da.unassigned_at IS NULL
            LEFT JOIN delivery_persons dp ON dp.id = da.delivery_person_id
            LEFT JOIN invoices inv ON inv.order_id = o.id
            LEFT JOIN invoices pinv ON pinv.order_id = o.parent_order_id
            """;

    private static final org.springframework.jdbc.core.RowMapper<OrderSummaryDto> ORDER_SUMMARY_ROW_MAPPER = (rs, rowNum) -> {
        String status = rs.getString("order_status");
        long shellQty = rs.getLong("shell_quantity");
        long borrowedQty = rs.getLong("borrowed_qty");
        long collectedQty = rs.getLong("collected_qty");
        String shellStatus = null;
        if (shellQty > 0) {
            if ("DRAFT".equals(status)) shellStatus = "CHUA_XAC_NHAN";
            else if (borrowedQty > 0) shellStatus = "MUON_VO";
            else if (collectedQty > 0) shellStatus = "DA_THU";
            else shellStatus = "MUA_VO";
        }
        return new OrderSummaryDto(
                rs.getObject("id", UUID.class),
                rs.getString("code"),
                rs.getObject("invoice_id", UUID.class),
                rs.getString("invoice_number"),
                rs.getTimestamp("invoice_issued_at") == null ? null : rs.getTimestamp("invoice_issued_at").toInstant(),
                rs.getTimestamp("created_at").toInstant(),
                rs.getObject("customer_id", UUID.class),
                rs.getString("customer_name"),
                rs.getString("customer_phone"),
                rs.getString("group_code"),
                rs.getString("items_summary"),
                shellStatus,
                shellQty,
                borrowedQty,
                rs.getString("order_status"),
                rs.getString("payment_status"),
                rs.getTimestamp("payment_confirmed_at") == null ? null : rs.getTimestamp("payment_confirmed_at").toInstant(),
                rs.getString("fulfillment_type"),
                rs.getLong("goods_amount"),
                rs.getLong("shell_charge_amount"),
                rs.getLong("shell_buyback_credit_amount"),
                rs.getLong("total_amount"),
                rs.getLong("paid_amount"),
                rs.getLong("debt_amount"),
                rs.getLong("store_payout_amount"),
                rs.getTimestamp("store_payout_confirmed_at") == null ? null : rs.getTimestamp("store_payout_confirmed_at").toInstant(),
                rs.getObject("seller_id", UUID.class),
                rs.getString("seller_name"),
                rs.getObject("shipper_id", UUID.class),
                rs.getString("shipper_name"),
                rs.getObject("parent_order_id", UUID.class),
                rs.getString("parent_invoice_number"));
    };

    @Transactional(readOnly = true)
    public OrderDetailDto get(UUID orderId, boolean isAdmin) {
        List<OrderSummaryDto> base = jdbc.query(ORDER_SUMMARY_SELECT + " WHERE o.id = ?", ORDER_SUMMARY_ROW_MAPPER, orderId);
        if (base.isEmpty() || ("CANCELLED".equals(base.getFirst().status()) && !isAdmin)) {
            throw new ResourceNotFoundException("Không tìm thấy đơn hàng");
        }
        OrderSummaryDto summary = base.getFirst();
        Map<String, Object> meta = jdbc.queryForMap("""
                SELECT COALESCE(o.note, '') AS note,
                       COALESCE(o.delivery_address_snapshot, '') AS delivery_address,
                       c.address AS customer_address,
                       o.cancelled_at,
                       cu.full_name AS cancelled_by_name,
                       (SELECT r.due_date FROM receivables r WHERE r.order_id = o.id LIMIT 1) AS debt_due_date,
                       COALESCE((SELECT SUM(b.quantity_outstanding) FROM borrowed_shell_balances b WHERE b.customer_id = o.customer_id), 0) AS customer_borrowed_outstanding
                FROM orders o
                JOIN customers c ON c.id = o.customer_id
                LEFT JOIN users cu ON cu.id = o.cancelled_by
                WHERE o.id = ?
                """, orderId);
        String note = (String) meta.get("note");
        String deliveryAddress = (String) meta.get("delivery_address");
        String customerAddress = (String) meta.get("customer_address");
        Instant cancelledAt = meta.get("cancelled_at") == null ? null : ((java.sql.Timestamp) meta.get("cancelled_at")).toInstant();
        String cancelledByName = (String) meta.get("cancelled_by_name");
        LocalDate debtDueDate = meta.get("debt_due_date") == null ? null : ((Date) meta.get("debt_due_date")).toLocalDate();
        long customerOutstanding = ((Number) meta.get("customer_borrowed_outstanding")).longValue();

        List<OrderItemDto> lines = jdbc.query("""
                SELECT oi.id, oi.product_id, oi.product_code_snapshot, oi.product_name_snapshot, pc.name AS category_name,
                       oi.brand_name_snapshot, oi.cylinder_weight_kg_snapshot, oi.unit_snapshot, oi.quantity,
                       oi.original_requested_quantity, oi.quantity_adjustment_reason, oi.unit_price_snapshot,
                       oi.goods_amount, oi.has_shell_snapshot, oi.shell_quantity, oi.shell_unit_price_snapshot,
                       oi.shell_charge_amount,
                       EXISTS (SELECT 1 FROM customer_product_prices cpp
                               WHERE cpp.customer_id = o.customer_id AND cpp.product_id = oi.product_id
                                 AND cpp.unit_price = oi.unit_price_snapshot) AS is_negotiated
                FROM order_items oi
                JOIN orders o ON o.id = oi.order_id
                JOIN products p ON p.id = oi.product_id
                JOIN product_categories pc ON pc.id = p.category_id
                WHERE oi.order_id = ? ORDER BY oi.created_at
                """,
                (rs, rowNum) -> {
                    BigDecimal w = rs.getBigDecimal("cylinder_weight_kg_snapshot");
                    long sup = rs.getLong("shell_unit_price_snapshot");
                    Long shellUnitPrice = rs.wasNull() ? null : sup;
                    return new OrderItemDto(
                            rs.getObject("id", UUID.class),
                            rs.getObject("product_id", UUID.class),
                            rs.getString("product_code_snapshot"),
                            rs.getString("product_name_snapshot"),
                            rs.getString("category_name"),
                            rs.getString("brand_name_snapshot"),
                            w == null ? null : w.intValue(),
                            rs.getString("unit_snapshot"),
                            rs.getLong("quantity"),
                            rs.getLong("original_requested_quantity"),
                            rs.getString("quantity_adjustment_reason"),
                            rs.getLong("unit_price_snapshot"),
                            rs.getBoolean("is_negotiated") ? "GIA_THOA_THUAN" : "GIA_MAC_DINH",
                            rs.getLong("goods_amount"),
                            rs.getBoolean("has_shell_snapshot"),
                            rs.getLong("shell_quantity"),
                            shellUnitPrice,
                            rs.getLong("shell_charge_amount"));
                },
                orderId);

        List<OrderPaymentDto> payments = jdbc.query("""
                SELECT p.id, p.received_at, p.amount, p.method, u.id AS actor_id, u.full_name AS actor_name
                FROM payments p
                JOIN users u ON u.id = p.received_by
                WHERE p.order_id = ?
                ORDER BY p.received_at ASC
                """,
                (rs, rowNum) -> {
                    String method = rs.getString("method");
                    String methodLabel = "CASH".equalsIgnoreCase(method)
                            ? "Tiền mặt"
                            : ("VIETQR".equalsIgnoreCase(method) ? "Chuyển khoản VietQR" : method);
                    return new OrderPaymentDto(
                            rs.getObject("id", UUID.class),
                            rs.getTimestamp("received_at").toInstant(),
                            rs.getLong("amount"),
                            methodLabel,
                            rs.getObject("actor_id", UUID.class),
                            rs.getString("actor_name"));
                },
                orderId);

        List<OrderShellResolutionDto> resolutions = jdbc.query("""
                SELECT osr.id, osr.order_item_id, oi.cylinder_weight_kg_snapshot, osr.resolution_type,
                       osr.quantity, osr.buyback_condition, osr.buyback_unit_price_snapshot,
                       osr.adjustment_amount, osr.confirmed_at, u.id AS actor_id, u.full_name AS actor_name
                FROM order_shell_resolutions osr
                JOIN order_items oi ON oi.id = osr.order_item_id
                JOIN users u ON u.id = osr.confirmed_by
                WHERE oi.order_id = ?
                ORDER BY osr.confirmed_at ASC
                """,
                (rs, rowNum) -> {
                    BigDecimal w = rs.getBigDecimal("cylinder_weight_kg_snapshot");
                    long bup = rs.getLong("buyback_unit_price_snapshot");
                    Long buybackPrice = rs.wasNull() ? null : bup;
                    return new OrderShellResolutionDto(
                            rs.getObject("id", UUID.class),
                            rs.getObject("order_item_id", UUID.class),
                            w == null ? null : w.intValue(),
                            rs.getString("resolution_type"),
                            rs.getLong("quantity"),
                            rs.getString("buyback_condition"),
                            buybackPrice,
                            rs.getLong("adjustment_amount"),
                            rs.getTimestamp("confirmed_at").toInstant(),
                            rs.getObject("actor_id", UUID.class),
                            rs.getString("actor_name"));
                },
                orderId);

        return new OrderDetailDto(summary, customerAddress, deliveryAddress, note, lines, payments,
                resolutions, debtDueDate, Math.min(summary.shellBorrowedQuantity(), customerOutstanding),
                cancelledAt, cancelledByName);
    }

    @Transactional
    public OrderDetailDto createDraft(CreateDraftOrderRequest req, UUID actorId) {
        CustomerMeta customer = loadCustomer(req.customerId());
        String fulfillment = normalizeFulfillment(req.deliveryMode());
        if ("DELIVERY".equals(fulfillment)) {
            requireActiveDeliveryPerson(req.shipperId());
        }
        LocalDate today = LocalDate.now(VN_ZONE);
        String invoiceNumber = nextInvoiceNumber(today);
        String code = "DH-" + today.format(CODE_DATE_FMT) + "-" + invoiceNumber.substring(invoiceNumber.lastIndexOf('-') + 1);

        SettingService.ShellPricingDto shellPricing = settingService.getShellPricing();
        List<ResolvedLine> resolvedLines = resolveLines(req.lines(), customer.id(), today, shellPricing, false);
        long goodsAmount = resolvedLines.stream().mapToLong(ResolvedLine::goodsAmount).sum();
        long shellChargeAmount = resolvedLines.stream().mapToLong(ResolvedLine::shellChargeAmount).sum();
        long totalAmount = goodsAmount + shellChargeAmount;

        UUID orderId = jdbc.queryForObject("""
                INSERT INTO orders (code, customer_id, created_by, order_status, payment_status, fulfillment_type,
                                    delivery_address_snapshot, note, goods_amount, shell_charge_amount,
                                    shell_buyback_credit_amount, total_amount, store_payout_amount)
                VALUES (?, ?, ?, 'DRAFT', 'UNPAID', ?, ?, ?, ?, ?, 0, ?, 0) RETURNING id
                """, UUID.class,
                code, customer.id(), actorId, fulfillment,
                "DELIVERY".equals(fulfillment) ? customer.address() : null,
                blankToNull(req.note()), goodsAmount, shellChargeAmount, totalAmount);

        insertOrderItems(orderId, resolvedLines);
        if ("DELIVERY".equals(fulfillment) && req.shipperId() != null) {
            jdbc.update("INSERT INTO delivery_assignments (order_id, delivery_person_id, assigned_by) VALUES (?, ?, ?)",
                    orderId, req.shipperId(), actorId);
        }
        createProvisionalInvoice(orderId, invoiceNumber, customer, resolvedLines, goodsAmount, shellChargeAmount, 0, totalAmount, 0, req.note(), actorId);
        auditService.record(actorId, "ORDER_CREATE_DRAFT", "order", orderId.toString(), null, Map.of("code", code, "totalAmount", totalAmount));
        return get(orderId, true);
    }

    @Transactional
    public OrderDetailDto updateDraft(UUID orderId, CreateDraftOrderRequest req, UUID actorId) {
        String status = requireDraftOrder(orderId);
        CustomerMeta customer = loadCustomer(req.customerId());
        String fulfillment = normalizeFulfillment(req.deliveryMode());
        if ("DELIVERY".equals(fulfillment)) {
            requireActiveDeliveryPerson(req.shipperId());
        }
        LocalDate today = LocalDate.now(VN_ZONE);
        SettingService.ShellPricingDto shellPricing = settingService.getShellPricing();
        List<ResolvedLine> resolvedLines = resolveLines(req.lines(), customer.id(), today, shellPricing, true);
        long goodsAmount = resolvedLines.stream().mapToLong(ResolvedLine::goodsAmount).sum();
        long shellChargeAmount = resolvedLines.stream().mapToLong(ResolvedLine::shellChargeAmount).sum();
        long totalAmount = goodsAmount + shellChargeAmount;

        jdbc.update("""
                UPDATE orders
                SET customer_id = ?, fulfillment_type = ?, delivery_address_snapshot = ?, note = ?,
                    goods_amount = ?, shell_charge_amount = ?, shell_buyback_credit_amount = 0,
                    total_amount = ?, store_payout_amount = 0, version = version + 1
                WHERE id = ?
                """, customer.id(), fulfillment, "DELIVERY".equals(fulfillment) ? customer.address() : null,
                blankToNull(req.note()), goodsAmount, shellChargeAmount, totalAmount, orderId);

        jdbc.update("DELETE FROM order_items WHERE order_id = ?", orderId);
        insertOrderItems(orderId, resolvedLines);

        jdbc.update("UPDATE delivery_assignments SET unassigned_at = now() WHERE order_id = ? AND unassigned_at IS NULL", orderId);
        if ("DELIVERY".equals(fulfillment) && req.shipperId() != null) {
            jdbc.update("INSERT INTO delivery_assignments (order_id, delivery_person_id, assigned_by) VALUES (?, ?, ?)",
                    orderId, req.shipperId(), actorId);
        }

        appendInvoiceRevision(orderId, "PROVISIONAL", customer, resolvedLines, goodsAmount, shellChargeAmount, 0, totalAmount, 0, req.note(), "Sửa đơn nháp", actorId);
        auditService.record(actorId, "ORDER_UPDATE_DRAFT", "order", orderId.toString(), Map.of("status", status), Map.of("totalAmount", totalAmount));
        return get(orderId, true);
    }

    @Transactional
    public OrderDetailDto cancelDraft(UUID orderId, CancelOrderRequest req, UUID actorId) {
        requireDraftOrder(orderId);
        jdbc.update("""
                UPDATE orders
                SET order_status = 'CANCELLED', cancelled_by = ?, cancelled_at = now(),
                    note = COALESCE(?, note), version = version + 1
                WHERE id = ?
                """, actorId, blankToNull(req == null ? null : req.reason()), orderId);
        auditService.record(actorId, "ORDER_CANCEL", "order", orderId.toString(), Map.of("status", "DRAFT"),
                Map.of("status", "CANCELLED", "reason", req == null ? "" : String.valueOf(req.reason())));
        return get(orderId, true);
    }

    /**
     * Xác nhận đơn 1 bước (Workflow v2):
     * Kiểm tồn (duyệt giảm + tạo đơn bổ sung nếu thiếu) → xác nhận vỏ → trừ kho → chốt tiền / trả khách / công nợ → COMPLETED + hóa đơn OFFICIAL.
     */
    @Transactional
    public ConfirmOrderResponse confirmOrder(UUID orderId, ConfirmOrderRequest req, UUID actorId) {
        requireDraftOrder(orderId);
        OrderDetailDto before = get(orderId, true);
        CustomerMeta customer = loadCustomer(before.summary().customerId());
        LocalDate today = LocalDate.now(VN_ZONE);
        SettingService.ShellPricingDto pricing = settingService.getShellPricing();

        // 1. Kiểm tra tồn kho & tính phần giữ lại / phần thiếu trong bộ nhớ (chưa ghi DB)
        List<OrderItemDto> keptItems = new ArrayList<>();
        List<OrderItemDto> missingItems = new ArrayList<>();
        List<OrderItemDto> deletedItems = new ArrayList<>();
        boolean hasShortage = false;
        for (OrderItemDto item : before.lines()) {
            long available = currentFullStock(item.productId());
            if (available < item.quantity()) {
                hasShortage = true;
                if (!req.approveShortage()) {
                    throw new BusinessException(HttpStatus.CONFLICT, "INSUFFICIENT_STOCK",
                            item.productName() + ": tồn kho chỉ còn " + available + ", cần duyệt giảm số lượng");
                }
                if (req.shortageReason() == null || req.shortageReason().isBlank()) {
                    throw new BusinessException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR",
                            "Bắt buộc ghi lý do duyệt giảm số lượng khi thiếu hàng");
                }
                long missing = item.quantity() - available;
                if (available > 0) {
                    long keptShell = Math.min(item.shellQuantity(), available);
                    long shellCharge = item.shellUnitPrice() == null ? 0 : keptShell * item.shellUnitPrice();
                    keptItems.add(new OrderItemDto(item.id(), item.productId(), item.productCode(), item.productName(),
                            item.categoryName(), item.brandName(), item.cylinderWeightKg(), item.unit(), available, item.originalRequestedQuantity(),
                            req.shortageReason().trim(), item.unitPrice(), item.priceSource(), available * item.unitPrice(),
                            item.hasShell(), keptShell, item.shellUnitPrice(), shellCharge));
                } else {
                    deletedItems.add(item);
                }
                missingItems.add(new OrderItemDto(item.id(), item.productId(), item.productCode(), item.productName(),
                        item.categoryName(), item.brandName(), item.cylinderWeightKg(), item.unit(), missing, missing, null,
                        item.unitPrice(), item.priceSource(), missing * item.unitPrice(), item.hasShell(),
                        Math.max(0, item.shellQuantity() - Math.min(item.shellQuantity(), available)),
                        item.shellUnitPrice(), 0));
            } else {
                keptItems.add(item);
            }
        }
        if (keptItems.isEmpty()) {
            throw new BusinessException(HttpStatus.CONFLICT, "INSUFFICIENT_STOCK", "Kho đã hết toàn bộ hàng của đơn này");
        }

        // 2. Validate vỏ & tính tiền thu mua vỏ (fail-fast trước khi ghi DB)
        Map<UUID, ShellLineResolutionInput> resByLine = new LinkedHashMap<>();
        if (req.shellResolutions() != null) {
            for (ShellLineResolutionInput r : req.shellResolutions()) {
                resByLine.put(r.orderItemId(), r);
            }
        }
        for (OrderItemDto item : keptItems) {
            if (!item.hasShell()) continue;
            long expectedReturn = Math.max(0, item.quantity() - item.shellQuantity());
            ShellLineResolutionInput res = resByLine.get(item.id());
            long collected = res == null ? expectedReturn : Math.max(0, res.collectedQuantity());
            long borrowed = res == null ? Math.max(0, expectedReturn - collected) : Math.max(0, res.borrowedQuantity());
            if (collected + borrowed != expectedReturn) {
                throw new BusinessException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR",
                        item.productName() + ": số vỏ trả + số vỏ nợ phải bằng " + expectedReturn);
            }
            if (borrowed > 0 && "VANG_LAI".equals(customer.group())) {
                throw new BusinessException("VANG_LAI_NO_SHELL_BORROW", "Khách vãng lai không được nợ vỏ");
            }
        }

        long buybackTotal = 0;
        if (req.buybacks() != null) {
            for (BuybackInput bb : req.buybacks()) {
                keptItems.stream()
                        .filter(i -> i.hasShell() && i.cylinderWeightKg() != null && i.cylinderWeightKg() == bb.cylinderWeightKg())
                        .findFirst()
                        .orElseThrow(() -> new BusinessException("BUYBACK_SIZE_MISMATCH",
                                "Đơn không có bình " + bb.cylinderWeightKg() + "kg nên không thu mua loại vỏ này"));
                buybackTotal += resolveBuybackPrice(pricing, bb.condition(), bb.cylinderWeightKg()) * bb.quantity();
            }
        }

        long goodsAmount = keptItems.stream().mapToLong(OrderItemDto::goodsAmount).sum();
        long shellChargeAmount = keptItems.stream().mapToLong(OrderItemDto::shellChargeAmount).sum();
        long totalAmount = Math.max(0, goodsAmount + shellChargeAmount - buybackTotal);
        long storePayoutAmount = Math.max(0, buybackTotal - goodsAmount - shellChargeAmount);

        if (storePayoutAmount > 0 && !req.payoutConfirmed()) {
            throw new BusinessException(HttpStatus.CONFLICT, "PAYOUT_NOT_CONFIRMED",
                    "Bắt buộc xác nhận đã chi trả lại khách " + storePayoutAmount + "đ trước khi hoàn thành đơn");
        }
        long cashReceived = req.cashReceivedAmount();
        if (cashReceived < 0 || cashReceived > totalAmount) {
            throw new BusinessException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR",
                    "Số tiền khách trả phải từ 0 đến " + totalAmount);
        }
        long debtAmount = totalAmount - cashReceived;
        if (debtAmount > 0 && "VANG_LAI".equals(customer.group())) {
            throw new BusinessException(HttpStatus.CONFLICT, "DEBT_NOT_ALLOWED", "Khách vãng lai không được mua nợ");
        }
        if (debtAmount > 0 && req.debtDueDate() != null && req.debtDueDate().isBefore(today)) {
            throw new BusinessException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", "Ngày hẹn thanh toán không được ở quá khứ");
        }

        // 3. Tất cả kiểm tra hợp lệ — bắt đầu ghi DB nguyên tử
        if (hasShortage) {
            for (OrderItemDto item : keptItems) {
                if (item.quantityAdjustmentReason() != null) {
                    jdbc.update("""
                            UPDATE order_items
                            SET quantity = ?, goods_amount = ?, shell_quantity = ?, shell_charge_amount = ?,
                                quantity_adjusted_by = ?, quantity_adjusted_at = now(), quantity_adjustment_reason = ?
                            WHERE id = ?
                            """, item.quantity(), item.goodsAmount(), item.shellQuantity(), item.shellChargeAmount(),
                            actorId, item.quantityAdjustmentReason(), item.id());
                }
            }
            for (OrderItemDto del : deletedItems) {
                jdbc.update("DELETE FROM order_items WHERE id = ?", del.id());
            }
        }

        for (OrderItemDto item : keptItems) {
            ProductMeta pm = loadProduct(item.productId());
            inventoryService.applyFullDelta(pm.warehouseId(), pm.id(), -item.quantity());
            jdbc.update("""
                    INSERT INTO inventory_movements (warehouse_id, movement_type, stock_type, product_id,
                                                     quantity_delta, reference_type, reference_id, created_by)
                    VALUES (?, 'BAN', 'FULL_PRODUCT', ?, ?, 'ORDER', ?, ?)
                    """, pm.warehouseId(), pm.id(), -item.quantity(), orderId, actorId);

            if (!item.hasShell()) continue;
            long expectedReturn = Math.max(0, item.quantity() - item.shellQuantity());
            ShellLineResolutionInput res = resByLine.get(item.id());
            long collected = res == null ? expectedReturn : Math.max(0, res.collectedQuantity());
            long borrowed = res == null ? Math.max(0, expectedReturn - collected) : Math.max(0, res.borrowedQuantity());
            if (collected > 0) {
                jdbc.update("""
                        INSERT INTO order_shell_resolutions (order_item_id, resolution_type, quantity, returned_brand_id,
                                                             returned_brand_name_snapshot, confirmed_by)
                        VALUES (?, 'COLLECTED', ?, ?, ?, ?)
                        """, item.id(), collected, pm.brandId(), pm.brandName(), actorId);
                inventoryService.applyEmptyDelta(pm.warehouseId(), pm.brandId(), pm.cylinderWeightKg(), collected);
            }
            if (borrowed > 0) {
                UUID resId = jdbc.queryForObject("""
                        INSERT INTO order_shell_resolutions (order_item_id, resolution_type, quantity, confirmed_by)
                        VALUES (?, 'BORROWED', ?, ?) RETURNING id
                        """, UUID.class, item.id(), borrowed, actorId);
                upsertBorrowedShell(customer.id(), pm.cylinderWeightKg(), borrowed, "LEND", resId, actorId);
            }
            long standaloneShells = Math.max(0, item.shellQuantity() - item.quantity());
            if (standaloneShells > 0) {
                inventoryService.applyEmptyDelta(pm.warehouseId(), pm.brandId(), pm.cylinderWeightKg(), -standaloneShells);
            }
        }

        if (req.buybacks() != null) {
            for (BuybackInput bb : req.buybacks()) {
                OrderItemDto anchor = keptItems.stream()
                        .filter(i -> i.hasShell() && i.cylinderWeightKg() != null && i.cylinderWeightKg() == bb.cylinderWeightKg())
                        .findFirst().orElseThrow();
                long unitPrice = resolveBuybackPrice(pricing, bb.condition(), bb.cylinderWeightKg());
                long credit = unitPrice * bb.quantity();
                ProductMeta pm = loadProduct(anchor.productId());
                UUID brandId = bb.returnedBrandId() != null ? bb.returnedBrandId() : pm.brandId();
                jdbc.update("""
                        INSERT INTO order_shell_resolutions (order_item_id, resolution_type, quantity, returned_brand_id,
                                                             buyback_condition, buyback_unit_price_snapshot, adjustment_amount, confirmed_by)
                        VALUES (?, 'BUYBACK', ?, ?, ?, ?, ?, ?)
                        """, anchor.id(), bb.quantity(), brandId, bb.condition(), unitPrice, -credit, actorId);
                inventoryService.applyEmptyDelta(pm.warehouseId(), brandId, BigDecimal.valueOf(bb.cylinderWeightKg()), bb.quantity());
            }
        }

        String paymentStatus = debtAmount == 0 ? "PAID" : (cashReceived > 0 ? "PARTIALLY_PAID" : "UNPAID");
        jdbc.update("""
                UPDATE orders
                SET order_status = 'COMPLETED', payment_status = ?, goods_amount = ?, shell_charge_amount = ?,
                    shell_buyback_credit_amount = ?, total_amount = ?, store_payout_amount = ?,
                    store_payout_confirmed_by = ?, store_payout_confirmed_at = CASE WHEN ? > 0 THEN now() ELSE NULL END,
                    completed_at = now(), version = version + 1
                WHERE id = ?
                """, paymentStatus, goodsAmount, shellChargeAmount, buybackTotal, totalAmount, storePayoutAmount,
                storePayoutAmount > 0 ? actorId : null, storePayoutAmount, orderId);

        jdbc.update("""
                INSERT INTO order_payment_confirmations (order_id, cash_received_amount, confirmed_by, note)
                VALUES (?, ?, ?, ?)
                """, orderId, cashReceived, actorId, blankToNull(req.note()));

        if (cashReceived > 0) {
            jdbc.update("""
                    INSERT INTO payments (order_id, customer_id, amount, method, received_by)
                    VALUES (?, ?, ?, 'CASH', ?)
                    """, orderId, customer.id(), cashReceived, actorId);
        }

        if (debtAmount > 0) {
            UUID cycleId = null;
            LocalDate dueDate;
            if ("THEO_KY".equals(customer.debtMode())) {
                LocalDate monthStart = today.withDayOfMonth(1);
                LocalDate monthEnd = today.withDayOfMonth(today.lengthOfMonth());
                cycleId = ensureDebtCycle(customer.id(), monthStart, monthEnd);
                dueDate = req.debtDueDate() != null ? req.debtDueDate() : monthEnd;
            } else {
                dueDate = req.debtDueDate() == null ? today.plusDays(30) : req.debtDueDate();
            }
            if (dueDate.isBefore(today)) {
                throw new BusinessException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", "Ngày hẹn thanh toán không được ở quá khứ");
            }
            long creditLimit = settingService.getSystemParameters().defaultDebtLimit();
            Long outstandingBefore = jdbc.queryForObject(
                    "SELECT COALESCE(SUM(amount_due - amount_paid), 0) FROM receivables WHERE customer_id = ? AND status <> 'PAID'",
                    Long.class, customer.id());
            long ob = outstandingBefore == null ? 0L : outstandingBefore;
            long oa = ob + debtAmount;
            Integer openCount = jdbc.queryForObject(
                    "SELECT COUNT(*) FROM receivables WHERE customer_id = ? AND status <> 'PAID'",
                    Integer.class, customer.id());
            int countBefore = openCount == null ? 0 : openCount;
            jdbc.update("""
                    INSERT INTO receivables (order_id, customer_id, debt_cycle_id, amount_due, amount_paid, status, due_date,
                                             credit_limit_snapshot, outstanding_before_snapshot, outstanding_after_snapshot,
                                             over_limit_flag, concurrent_debt_count_snapshot, over_concurrent_threshold_flag)
                    VALUES (?, ?, ?, ?, 0, 'OPEN', ?, ?, ?, ?, ?, ?, ?)
                    """, orderId, customer.id(), cycleId, debtAmount, Date.valueOf(dueDate),
                    creditLimit, ob, oa, oa > creditLimit, countBefore + 1, (countBefore + 1) > customer.concurrentDebtThreshold());
        }

        // Chuyển hóa đơn sang OFFICIAL
        jdbc.update("UPDATE invoices SET status = 'OFFICIAL', issued_at = now() WHERE order_id = ?", orderId);

        // Tạo đơn nháp bổ sung nếu có thiếu hàng
        OrderDetailDto supplement = null;
        if (hasShortage && !missingItems.isEmpty()) {
            supplement = createSupplementDraft(before, customer, missingItems, actorId);
        }

        auditService.record(actorId, "ORDER_CONFIRM", "order", orderId.toString(),
                Map.of("status", "DRAFT"), Map.of("status", "COMPLETED", "totalAmount", totalAmount, "cashReceived", cashReceived, "debtAmount", debtAmount));
        return new ConfirmOrderResponse(get(orderId, true), supplement);
    }

    @Transactional
    public OrderDetailDto assignShipper(UUID orderId, UUID shipperId, UUID actorId) {
        requireDraftOrder(orderId);
        OrderDetailDto current = get(orderId, true);
        if (shipperId != null) {
            requireActiveDeliveryPerson(shipperId);
        }
        jdbc.update("UPDATE delivery_assignments SET unassigned_at = now() WHERE order_id = ? AND unassigned_at IS NULL", orderId);
        if (shipperId != null) {
            jdbc.update("INSERT INTO delivery_assignments (order_id, delivery_person_id, assigned_by) VALUES (?, ?, ?)",
                    orderId, shipperId, actorId);
            jdbc.update("""
                    UPDATE orders SET fulfillment_type = 'DELIVERY',
                           delivery_address_snapshot = COALESCE(delivery_address_snapshot, (SELECT address FROM customers WHERE id = customer_id)),
                           version = version + 1
                    WHERE id = ?
                    """, orderId);
        }
        auditService.record(actorId, "ORDER_ASSIGN_SHIPPER", "order", orderId.toString(),
                Map.of("shipperId", String.valueOf(current.summary().shipperId())),
                Map.of("shipperId", String.valueOf(shipperId)));
        return get(orderId, true);
    }

    @Transactional
    public OrderDetailDto returnShellsForOrder(UUID orderId, long quantity, UUID actorId) {
        OrderDetailDto detail = get(orderId, true);
        if ("CANCELLED".equals(detail.summary().status()) || detail.summary().shellBorrowedQuantity() <= 0) {
            throw new BusinessException(HttpStatus.CONFLICT, "ORDER_NOT_BORROWING", "Đơn này không có vỏ đang mượn");
        }
        Integer weight = detail.lines().stream()
                .filter(OrderItemDto::hasShell)
                .map(OrderItemDto::cylinderWeightKg)
                .filter(java.util.Objects::nonNull)
                .findFirst()
                .orElse(12);
        UUID brandId = detail.lines().stream()
                .filter(OrderItemDto::hasShell)
                .findFirst()
                .map(i -> loadProduct(i.productId()).brandId())
                .orElse(null);
        returnBorrowedShells(detail.summary().customerId(), new ReturnShellRequest(weight, quantity, brandId), actorId);
        return get(orderId, true);
    }

    @Transactional
    public void returnBorrowedShells(UUID customerId, ReturnShellRequest req, UUID actorId) {
        BigDecimal weight = BigDecimal.valueOf(req.cylinderWeightKg());
        Long outstanding = jdbc.queryForObject(
                "SELECT COALESCE((SELECT quantity_outstanding FROM borrowed_shell_balances WHERE customer_id = ? AND cylinder_weight_kg = ?), 0)",
                Long.class, customerId, weight);
        if (outstanding == null || req.quantity() > outstanding) {
            throw new BusinessException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR",
                    "Số vỏ thu hồi vượt quá số khách đang mượn (" + (outstanding == null ? 0 : outstanding) + ")");
        }
        upsertBorrowedShell(customerId, weight, -req.quantity(), "RETURN", null, actorId);
        if (req.brandId() != null) {
            UUID gasWarehouseId = jdbc.queryForObject("SELECT id FROM warehouses WHERE code = 'WH-GAS'", UUID.class);
            inventoryService.applyEmptyDelta(gasWarehouseId, req.brandId(), weight, req.quantity());
        }
        auditService.record(actorId, "SHELL_RETURN", "customer", customerId.toString(), null, req);
    }

    /* -------------------------------- Helpers -------------------------------- */

    private OrderDetailDto createSupplementDraft(OrderDetailDto parent, CustomerMeta customer,
                                                 List<OrderItemDto> missingItems, UUID actorId) {
        LocalDate today = LocalDate.now(VN_ZONE);
        String invoiceNumber = nextInvoiceNumber(today);
        String code = "DH-" + today.format(CODE_DATE_FMT) + "-" + invoiceNumber.substring(invoiceNumber.lastIndexOf('-') + 1);
        long goods = missingItems.stream().mapToLong(OrderItemDto::goodsAmount).sum();
        long shellCharge = missingItems.stream().mapToLong(i -> i.shellUnitPrice() == null ? 0 : i.shellQuantity() * i.shellUnitPrice()).sum();
        long total = goods + shellCharge;
        UUID suppId = jdbc.queryForObject("""
                INSERT INTO orders (code, customer_id, created_by, order_status, payment_status, fulfillment_type,
                                    delivery_address_snapshot, note, goods_amount, shell_charge_amount,
                                    shell_buyback_credit_amount, total_amount, store_payout_amount, parent_order_id)
                VALUES (?, ?, ?, 'DRAFT', 'UNPAID', ?, ?, ?, ?, ?, 0, ?, 0, ?) RETURNING id
                """, UUID.class,
                code, customer.id(), actorId, parent.summary().fulfillmentType(),
                parent.deliveryAddress(), "Bổ sung cho #" + parent.summary().invoiceNumber(),
                goods, shellCharge, total, parent.summary().id());
        for (OrderItemDto m : missingItems) {
            long sc = m.shellUnitPrice() == null ? 0 : m.shellQuantity() * m.shellUnitPrice();
            jdbc.update("""
                    INSERT INTO order_items (order_id, product_id, product_code_snapshot, product_name_snapshot,
                                             brand_name_snapshot, cylinder_weight_kg_snapshot, unit_snapshot,
                                             quantity, original_requested_quantity, unit_price_snapshot, goods_amount,
                                             has_shell_snapshot, shell_quantity, shell_unit_price_snapshot, shell_charge_amount)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """, suppId, m.productId(), m.productCode(), m.productName(), m.brandName(),
                    m.cylinderWeightKg() == null ? null : BigDecimal.valueOf(m.cylinderWeightKg()),
                    m.unit(), m.quantity(), m.quantity(), m.unitPrice(), m.goodsAmount(),
                    m.hasShell(), m.shellQuantity(), m.shellUnitPrice(), sc);
        }
        if (parent.summary().shipperId() != null) {
            jdbc.update("INSERT INTO delivery_assignments (order_id, delivery_person_id, assigned_by) VALUES (?, ?, ?)",
                    suppId, parent.summary().shipperId(), actorId);
        }
        jdbc.update("INSERT INTO invoices (order_id, invoice_number, status) VALUES (?, ?, 'PROVISIONAL')", suppId, invoiceNumber);
        return get(suppId, true);
    }

    private void upsertBorrowedShell(UUID customerId, BigDecimal weightKg, long delta, String txnType, UUID sourceResId, UUID actorId) {
        jdbc.update("""
                INSERT INTO borrowed_shell_balances (customer_id, cylinder_weight_kg, quantity_outstanding)
                VALUES (?, ?, 0) ON CONFLICT (customer_id, cylinder_weight_kg) DO NOTHING
                """, customerId, weightKg);
        jdbc.update("""
                UPDATE borrowed_shell_balances
                SET quantity_outstanding = quantity_outstanding + ?, updated_at = now(), version = version + 1
                WHERE customer_id = ? AND cylinder_weight_kg = ?
                """, delta, customerId, weightKg);
        jdbc.update("""
                INSERT INTO borrowed_shell_transactions (customer_id, cylinder_weight_kg, txn_type, quantity, source_resolution_id, actor_id)
                VALUES (?, ?, ?, ?, ?, ?)
                """, customerId, weightKg, txnType, Math.abs(delta), sourceResId, actorId);
    }

    private UUID ensureDebtCycle(UUID customerId, LocalDate cycleStart, LocalDate cycleDueDate) {
        jdbc.update("""
                INSERT INTO debt_cycles (customer_id, cycle_start, cycle_due_date, status)
                VALUES (?, ?, ?, 'OPEN') ON CONFLICT (customer_id, cycle_start) DO NOTHING
                """, customerId, Date.valueOf(cycleStart), Date.valueOf(cycleDueDate));
        return jdbc.queryForObject(
                "SELECT id FROM debt_cycles WHERE customer_id = ? AND cycle_start = ?",
                UUID.class, customerId, Date.valueOf(cycleStart));
    }

    private void createProvisionalInvoice(UUID orderId, String invoiceNumber, CustomerMeta customer,
                                          List<ResolvedLine> lines, long goods, long shellCharge, long buyback,
                                          long total, long payout, String note, UUID actorId) {
        UUID invoiceId = jdbc.queryForObject(
                "INSERT INTO invoices (order_id, invoice_number, status) VALUES (?, ?, 'PROVISIONAL') RETURNING id",
                UUID.class, orderId, invoiceNumber);
        insertRevisionAndItems(invoiceId, 1, "PROVISIONAL", customer, lines, goods, shellCharge, buyback, total, payout, note, null, actorId);
    }

    private void appendInvoiceRevision(UUID orderId, String status, CustomerMeta customer,
                                       List<ResolvedLine> lines, long goods, long shellCharge, long buyback,
                                       long total, long payout, String note, String reason, UUID actorId) {
        UUID invoiceId = jdbc.queryForObject("SELECT id FROM invoices WHERE order_id = ?", UUID.class, orderId);
        Integer maxNo = jdbc.queryForObject("SELECT COALESCE(MAX(revision_no), 0) FROM invoice_revisions WHERE invoice_id = ?", Integer.class, invoiceId);
        insertRevisionAndItems(invoiceId, (maxNo == null ? 0 : maxNo) + 1, status, customer, lines, goods, shellCharge, buyback, total, payout, note, reason, actorId);
    }

    private void insertRevisionAndItems(UUID invoiceId, int revNo, String status, CustomerMeta customer,
                                        List<ResolvedLine> lines, long goods, long shellCharge, long buyback,
                                        long total, long payout, String note, String reason, UUID actorId) {
        SettingService.StoreProfileDto store = settingService.getStoreProfile();
        UUID revId = jdbc.queryForObject("""
                INSERT INTO invoice_revisions (invoice_id, revision_no, revision_status,
                    customer_name_snapshot, customer_address_snapshot,
                    store_name_snapshot, store_address_snapshot, store_phone_snapshot, store_tax_code_snapshot,
                    goods_amount, shell_charge_amount, shell_buyback_credit_amount, total_amount, store_payout_amount,
                    note_snapshot, created_by, reason)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING id
                """, UUID.class,
                invoiceId, revNo, status, customer.name(), customer.address(),
                store.name(), store.address(), store.phone(), store.taxCode(),
                goods, shellCharge, buyback, total, payout, blankToNull(note), actorId, blankToNull(reason));
        int lineNo = 1;
        for (ResolvedLine line : lines) {
            jdbc.update("""
                    INSERT INTO invoice_items (revision_id, line_no, line_type, product_code_snapshot, product_name_snapshot,
                                               brand_snapshot, size_snapshot, description_snapshot, unit_snapshot,
                                               quantity, unit_price, line_amount)
                    VALUES (?, ?, 'PRODUCT', ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """, revId, lineNo++, line.product().code(), line.product().name(), line.product().brandName(),
                    line.product().cylinderWeightKg(), line.product().name(), line.product().unit(),
                    line.quantity(), line.unitPrice(), line.goodsAmount());
            if (line.shellChargeAmount() > 0) {
                jdbc.update("""
                        INSERT INTO invoice_items (revision_id, line_no, line_type, size_snapshot, description_snapshot,
                                                   unit_snapshot, quantity, unit_price, line_amount)
                        VALUES (?, ?, 'SHELL_CHARGE', ?, ?, 'vỏ', ?, ?, ?)
                        """, revId, lineNo++, line.product().cylinderWeightKg(),
                        "Vỏ bình " + line.product().cylinderWeightKg().intValue() + "kg kèm theo",
                        line.shellQuantity(), line.shellUnitPrice(), line.shellChargeAmount());
            }
        }
        jdbc.update("UPDATE invoices SET current_revision_id = ? WHERE id = ?", revId, invoiceId);
    }

    private void insertOrderItems(UUID orderId, List<ResolvedLine> lines) {
        for (ResolvedLine line : lines) {
            jdbc.update("""
                    INSERT INTO order_items (order_id, product_id, product_code_snapshot, product_name_snapshot,
                                             brand_name_snapshot, cylinder_weight_kg_snapshot, unit_snapshot,
                                             quantity, original_requested_quantity, unit_price_snapshot, goods_amount,
                                             has_shell_snapshot, shell_quantity, shell_unit_price_snapshot, shell_charge_amount)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """, orderId, line.product().id(), line.product().code(), line.product().name(),
                    line.product().brandName(), line.product().cylinderWeightKg(), line.product().unit(),
                    line.quantity(), line.quantity(), line.unitPrice(), line.goodsAmount(),
                    line.product().hasShell(), line.shellQuantity(), line.shellUnitPrice(), line.shellChargeAmount());
        }
    }

    private List<ResolvedLine> resolveLines(List<DraftLineInput> inputs, UUID customerId, LocalDate today,
                                            SettingService.ShellPricingDto shellPricing, boolean allowExtraShell) {
        List<ResolvedLine> out = new ArrayList<>();
        for (DraftLineInput in : inputs) {
            ProductMeta p = loadProduct(in.productId());
            long shellQty = p.hasShell() ? (in.shellCount() == null ? 0L : in.shellCount()) : 0L;
            if (!allowExtraShell && shellQty > in.quantity()) {
                throw new BusinessException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", "Số vỏ kèm theo không được vượt số bình");
            }
            long unitPrice = resolveEffectiveUnitPrice(customerId, p.id(), today);
            Long shellUnitPrice = p.hasShell()
                    ? (p.cylinderWeightKg().intValue() == 45 ? shellPricing.salePrice().LON() : shellPricing.salePrice().NHO())
                    : null;
            long goodsAmount = unitPrice * in.quantity();
            long shellCharge = shellUnitPrice == null ? 0L : shellUnitPrice * shellQty;
            out.add(new ResolvedLine(p, in.quantity(), unitPrice, goodsAmount, shellQty, shellUnitPrice, shellCharge));
        }
        return out;
    }

    private long resolveEffectiveUnitPrice(UUID customerId, UUID productId, LocalDate today) {
        List<Long> negotiated = jdbc.query("""
                SELECT unit_price FROM customer_product_prices
                WHERE customer_id = ? AND product_id = ? AND effective_from <= ?
                  AND (effective_to IS NULL OR effective_to > ?)
                ORDER BY effective_from DESC LIMIT 1
                """, (rs, rowNum) -> rs.getLong(1), customerId, productId, Date.valueOf(today), Date.valueOf(today));
        if (!negotiated.isEmpty()) return negotiated.getFirst();
        List<Long> def = jdbc.query("""
                SELECT unit_price FROM product_prices
                WHERE product_id = ? AND effective_from <= ?
                  AND (effective_to IS NULL OR effective_to > ?)
                ORDER BY effective_from DESC LIMIT 1
                """, (rs, rowNum) -> rs.getLong(1), productId, Date.valueOf(today), Date.valueOf(today));
        if (def.isEmpty()) {
            throw new BusinessException("PRICE_NOT_CONFIGURED", "Sản phẩm chưa có giá bán hiệu lực");
        }
        return def.getFirst();
    }

    private String nextInvoiceNumber(LocalDate date) {
        Integer num = jdbc.queryForObject("""
                INSERT INTO invoice_number_counters (invoice_date, last_number, updated_at)
                VALUES (?, 1, now())
                ON CONFLICT (invoice_date)
                DO UPDATE SET last_number = invoice_number_counters.last_number + 1, updated_at = now()
                RETURNING last_number
                """, Integer.class, Date.valueOf(date));
        return date.format(INV_DATE_FMT) + "-" + String.format("%03d", num == null ? 1 : num);
    }

    private String requireDraftOrder(UUID orderId) {
        List<String> rows = jdbc.query("SELECT order_status FROM orders WHERE id = ?", (rs, rowNum) -> rs.getString(1), orderId);
        if (rows.isEmpty()) throw new ResourceNotFoundException("Không tìm thấy đơn hàng");
        String status = rows.getFirst();
        if (!"DRAFT".equals(status)) {
            throw new BusinessException(HttpStatus.CONFLICT, "ORDER_NOT_DRAFT", "Chỉ thao tác được trên đơn nháp (DRAFT)");
        }
        return status;
    }

    private CustomerMeta loadCustomer(UUID id) {
        List<CustomerMeta> list = jdbc.query("""
                SELECT id, name, address, group_code, allow_debt, debt_mode, concurrent_debt_threshold
                FROM customers WHERE id = ?
                """,
                (rs, rowNum) -> new CustomerMeta(
                        rs.getObject("id", UUID.class), rs.getString("name"), rs.getString("address"),
                        rs.getString("group_code"), rs.getBoolean("allow_debt"), rs.getString("debt_mode"),
                        rs.getInt("concurrent_debt_threshold")),
                id);
        if (list.isEmpty()) throw new ResourceNotFoundException("Không tìm thấy khách hàng");
        return list.getFirst();
    }

    private ProductMeta loadProduct(UUID id) {
        List<ProductMeta> list = jdbc.query("""
                SELECT p.id, p.code, p.name, p.brand_id, b.name AS brand_name, p.unit, p.has_shell,
                       p.cylinder_weight_kg, c.warehouse_id
                FROM products p
                JOIN brands b ON b.id = p.brand_id
                JOIN product_categories c ON c.id = p.category_id
                WHERE p.id = ?
                """,
                (rs, rowNum) -> new ProductMeta(
                        rs.getObject("id", UUID.class), rs.getString("code"), rs.getString("name"),
                        rs.getObject("brand_id", UUID.class), rs.getString("brand_name"), rs.getString("unit"),
                        rs.getBoolean("has_shell"), rs.getBigDecimal("cylinder_weight_kg"),
                        rs.getObject("warehouse_id", UUID.class)),
                id);
        if (list.isEmpty()) throw new ResourceNotFoundException("Không tìm thấy sản phẩm");
        return list.getFirst();
    }

    private long currentFullStock(UUID productId) {
        Long qty = jdbc.queryForObject("""
                SELECT COALESCE(ib.full_quantity, 0)
                FROM products p
                JOIN product_categories c ON c.id = p.category_id
                LEFT JOIN inventory_balances ib ON ib.warehouse_id = c.warehouse_id AND ib.product_id = p.id
                WHERE p.id = ?
                """, Long.class, productId);
        return qty == null ? 0L : qty;
    }

    private void requireActiveDeliveryPerson(UUID shipperId) {
        if (shipperId == null) {
            throw new BusinessException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", "Đơn giao tận nơi bắt buộc chọn người giao hàng");
        }
        List<Boolean> list = jdbc.query("SELECT is_active FROM delivery_persons WHERE id = ?",
                (rs, rowNum) -> rs.getBoolean(1), shipperId);
        if (list.isEmpty() || !list.getFirst()) {
            throw new BusinessException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", "Người giao hàng không tồn tại hoặc đã ngừng làm việc");
        }
    }

    private static long resolveBuybackPrice(SettingService.ShellPricingDto pricing, String condition, int weightKg) {
        SettingService.ShellSizePriceDto size = switch (condition.trim().toUpperCase()) {
            case "SAME_BRAND_NEW", "CUNG_HANG_MOI" -> pricing.buyback().CUNG_HANG_MOI();
            case "SAME_BRAND_USED", "CUNG_HANG_CU" -> pricing.buyback().CUNG_HANG_CU();
            case "OTHER_BRAND", "KHAC_HANG" -> pricing.buyback().KHAC_HANG();
            default -> throw new BusinessException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", "Tình trạng vỏ thu mua không hợp lệ: " + condition);
        };
        return weightKg == 45 ? size.LON() : size.NHO();
    }

    private static String normalizeFulfillment(String mode) {
        if ("DELIVERY".equalsIgnoreCase(mode) || "GIAO_TAN_NOI".equalsIgnoreCase(mode)) return "DELIVERY";
        return "PICKUP";
    }

    private static String mapStatusFilter(String s) {
        return switch (s.trim().toUpperCase()) {
            case "NHAP", "DRAFT" -> "DRAFT";
            case "HOAN_THANH", "COMPLETED" -> "COMPLETED";
            case "HUY", "CANCELLED" -> "CANCELLED";
            default -> s.trim().toUpperCase();
        };
    }

    private static String mapPaymentFilter(String s) {
        return switch (s.trim().toUpperCase()) {
            case "CHUA_THANH_TOAN", "UNPAID" -> "UNPAID";
            case "TRA_MOT_PHAN", "PARTIALLY_PAID" -> "PARTIALLY_PAID";
            case "DA_THANH_TOAN", "PAID" -> "PAID";
            default -> s.trim().toUpperCase();
        };
    }

    private static String blankToNull(String s) {
        return s == null || s.isBlank() ? null : s.trim();
    }

    private record CustomerMeta(UUID id, String name, String address, String group, boolean allowDebt,
                                String debtMode, int concurrentDebtThreshold) {
    }

    private record ProductMeta(UUID id, String code, String name, UUID brandId, String brandName, String unit,
                               boolean hasShell, BigDecimal cylinderWeightKg, UUID warehouseId) {
    }

    private record ResolvedLine(ProductMeta product, long quantity, long unitPrice, long goodsAmount,
                                long shellQuantity, Long shellUnitPrice, long shellChargeAmount) {
    }

    public record OrderSummaryDto(
            UUID id, String code, UUID invoiceId, String invoiceNumber, Instant invoiceIssuedAt, Instant createdAt,
            UUID customerId, String customerName, String customerPhone, String customerGroup,
            String itemsSummary, String shellStatus, long shellQuantity, long shellBorrowedQuantity,
            String status, String paymentStatus, Instant paymentConfirmedAt, String fulfillmentType,
            long goodsAmount, long shellChargeAmount, long shellBuybackCreditAmount, long totalAmount,
            long paidAmount, long debtAmount, long storePayoutAmount, Instant storePayoutConfirmedAt,
            UUID sellerId, String sellerName, UUID shipperId, String shipperName,
            UUID parentOrderId, String parentInvoiceNumber
    ) {
    }

    public record OrderItemDto(
            UUID id, UUID productId, String productCode, String productName, String categoryName, String brandName,
            Integer cylinderWeightKg, String unit, long quantity, long originalRequestedQuantity,
            String quantityAdjustmentReason, long unitPrice, String priceSource, long goodsAmount,
            boolean hasShell, long shellQuantity, Long shellUnitPrice, long shellChargeAmount
    ) {
    }

    public record OrderPaymentDto(UUID id, Instant paidAt, long amount, String method, UUID actorId, String actorName) {
    }

    public record OrderShellResolutionDto(
            UUID id, UUID orderItemId, Integer cylinderWeightKg, String resolutionType,
            long quantity, String buybackCondition, Long buybackUnitPrice, long adjustmentAmount,
            Instant confirmedAt, UUID actorId, String actorName
    ) {
    }

    public record OrderDetailDto(
            OrderSummaryDto summary, String customerAddress, String deliveryAddress, String note,
            List<OrderItemDto> lines, List<OrderPaymentDto> payments,
            List<OrderShellResolutionDto> shellResolutions, LocalDate debtDueDate,
            long shellOutstanding, Instant cancelledAt, String cancelledByName
    ) {
    }

    public record AssignShipperRequest(UUID shipperId) {
    }

    public record ReturnOrderShellRequest(@Min(1) long quantity) {
    }

    public record DraftLineInput(@NotNull UUID productId, @Min(1) long quantity, @Min(0) Long shellCount) {
    }

    public record CreateDraftOrderRequest(
            @NotNull UUID customerId,
            @NotBlank String deliveryMode,
            @NotEmpty List<@Valid DraftLineInput> lines,
            UUID shipperId,
            @Size(max = 255) String note
    ) {
    }

    public record CancelOrderRequest(@Size(max = 255) String reason) {
    }

    public record ShellLineResolutionInput(@NotNull UUID orderItemId, @Min(0) long collectedQuantity, @Min(0) long borrowedQuantity) {
    }

    public record BuybackInput(int cylinderWeightKg, @NotBlank String condition, @Min(1) long quantity, UUID returnedBrandId) {
    }

    public record ConfirmOrderRequest(
            List<@Valid ShellLineResolutionInput> shellResolutions,
            List<@Valid BuybackInput> buybacks,
            @Min(0) long cashReceivedAmount,
            LocalDate debtDueDate,
            boolean approveShortage,
            @Size(max = 255) String shortageReason,
            boolean payoutConfirmed,
            @Size(max = 255) String note
    ) {
    }

    public record ConfirmOrderResponse(OrderDetailDto order, OrderDetailDto supplement) {
    }

    public record ReturnShellRequest(int cylinderWeightKg, @Min(1) long quantity, UUID brandId) {
    }
}
