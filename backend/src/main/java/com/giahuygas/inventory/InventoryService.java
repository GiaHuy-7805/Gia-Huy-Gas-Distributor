package com.giahuygas.inventory;

import com.giahuygas.audit.AuditService;
import com.giahuygas.common.BusinessException;
import com.giahuygas.common.PageResponse;
import com.giahuygas.common.ResourceNotFoundException;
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
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
public class InventoryService {

    private final JdbcTemplate jdbc;
    private final AuditService auditService;

    public InventoryService(JdbcTemplate jdbc, AuditService auditService) {
        this.jdbc = jdbc;
        this.auditService = auditService;
    }

    @Transactional(readOnly = true)
    public InventoryOverviewDto getOverview() {
        List<InventoryItemDto> items = jdbc.query("""
                SELECT p.id AS product_id, p.code, p.name, b.name AS brand, c.code AS category, c.name AS category_name,
                       w.code AS warehouse_code, w.name AS warehouse_name, p.unit, p.has_shell,
                       COALESCE(ib.full_quantity, 0) AS full_quantity,
                       CASE WHEN p.has_shell THEN COALESCE(esb.quantity_on_hand, 0) ELSE NULL END AS empty_shells,
                       c.min_stock_default AS min_stock
                FROM products p
                JOIN product_categories c ON c.id = p.category_id
                JOIN warehouses w ON w.id = c.warehouse_id
                JOIN brands b ON b.id = p.brand_id
                LEFT JOIN inventory_balances ib ON ib.warehouse_id = c.warehouse_id AND ib.product_id = p.id
                LEFT JOIN empty_shell_balances esb ON esb.warehouse_id = c.warehouse_id
                     AND esb.brand_id = p.brand_id AND esb.cylinder_weight_kg = p.cylinder_weight_kg
                WHERE p.is_active = TRUE
                ORDER BY c.code, p.name
                """,
                (rs, rowNum) -> {
                    long empty = rs.getLong("empty_shells");
                    Long emptyShells = rs.wasNull() ? null : empty;
                    return new InventoryItemDto(
                            rs.getObject("product_id", UUID.class),
                            rs.getString("code"),
                            rs.getString("name"),
                            rs.getString("brand"),
                            rs.getString("category"),
                            rs.getString("category_name"),
                            rs.getString("warehouse_code"),
                            rs.getString("warehouse_name"),
                            rs.getString("unit"),
                            rs.getBoolean("has_shell"),
                            rs.getLong("full_quantity"),
                            emptyShells,
                            rs.getLong("min_stock"));
                });
        return new InventoryOverviewDto(items);
    }

    @Transactional
    public List<StockMovementDto> receiveStock(ReceiveStockRequest req, UUID actorId) {
        UUID batchRef = UUID.randomUUID();
        List<StockMovementDto> created = new ArrayList<>();
        for (ReceiveLineInput line : req.lines()) {
            ProductStockTarget target = findTarget(line.productId());
            long newFull = applyFullDelta(target.warehouseId(), target.productId(), line.quantity());
            UUID movId = jdbc.queryForObject("""
                    INSERT INTO inventory_movements (warehouse_id, movement_type, stock_type, product_id,
                                                     quantity_delta, reference_type, reference_id, created_by, note)
                    VALUES (?, 'NHAP', 'FULL_PRODUCT', ?, ?, 'STOCK_RECEIPT', ?, ?, ?) RETURNING id
                    """, UUID.class, target.warehouseId(), target.productId(), line.quantity(), batchRef, actorId,
                    buildNote(req.reference(), req.note()));
            created.add(new StockMovementDto(
                    movId, Instant.now(), "NHAP", target.productId(),
                    target.name() + " · " + target.brandName(), target.unit(), target.hasShell(),
                    line.quantity(), 0, newFull, target.hasShell() ? currentEmpty(target) : null,
                    req.reference(), req.note()));
        }
        auditService.record(actorId, "INVENTORY_RECEIVE", "inventory", batchRef.toString(), null, req);
        return created;
    }

    @Transactional
    public StockMovementDto adjustStock(AdjustStockRequest req, UUID actorId) {
        if (req.delta() == 0) {
            throw new BusinessException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", "Lượng điều chỉnh phải khác 0");
        }
        ProductStockTarget target = findTarget(req.productId());
        UUID refId = UUID.randomUUID();
        boolean isEmpty = "EMPTY".equalsIgnoreCase(req.bucket());
        if (isEmpty && !target.hasShell()) {
            throw new BusinessException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", "Sản phẩm này không có vỏ");
        }
        long fullAfter;
        Long emptyAfter;
        UUID movId;
        if (isEmpty) {
            long newEmpty = applyEmptyDelta(target.warehouseId(), target.brandId(), target.cylinderWeightKg(), req.delta());
            fullAfter = currentFull(target);
            emptyAfter = newEmpty;
            movId = jdbc.queryForObject("""
                    INSERT INTO inventory_movements (warehouse_id, movement_type, stock_type, brand_id, cylinder_weight_kg,
                                                     quantity_delta, reference_type, reference_id, created_by, note)
                    VALUES (?, 'DIEU_CHINH', 'EMPTY_SHELL', ?, ?, ?, 'STOCK_ADJUSTMENT', ?, ?, ?) RETURNING id
                    """, UUID.class, target.warehouseId(), target.brandId(), target.cylinderWeightKg(),
                    req.delta(), refId, actorId, req.reason().trim());
        } else {
            fullAfter = applyFullDelta(target.warehouseId(), target.productId(), req.delta());
            emptyAfter = target.hasShell() ? currentEmpty(target) : null;
            movId = jdbc.queryForObject("""
                    INSERT INTO inventory_movements (warehouse_id, movement_type, stock_type, product_id,
                                                     quantity_delta, reference_type, reference_id, created_by, note)
                    VALUES (?, 'DIEU_CHINH', 'FULL_PRODUCT', ?, ?, 'STOCK_ADJUSTMENT', ?, ?, ?) RETURNING id
                    """, UUID.class, target.warehouseId(), target.productId(), req.delta(), refId, actorId, req.reason().trim());
        }
        auditService.record(actorId, "INVENTORY_ADJUST", "inventory", target.productId().toString(), null,
                Map.of("bucket", req.bucket(), "delta", req.delta(), "reason", req.reason()));
        return new StockMovementDto(
                movId, Instant.now(), "DIEU_CHINH", target.productId(),
                target.name() + " · " + target.brandName(), target.unit(), target.hasShell(),
                isEmpty ? 0 : req.delta(), isEmpty ? req.delta() : 0, fullAfter, emptyAfter, null, req.reason().trim());
    }

    @Transactional(readOnly = true)
    public PageResponse<StockMovementRowDto> listMovements(UUID productId, String type, int page, int pageSize) {
        int safePage = Math.max(1, page);
        int safeSize = Math.min(Math.max(1, pageSize), 100);
        StringBuilder where = new StringBuilder(" WHERE 1=1");
        List<Object> params = new ArrayList<>();
        if (productId != null) {
            where.append(" AND m.product_id = ?");
            params.add(productId);
        }
        if (type != null && !type.isBlank()) {
            where.append(" AND m.movement_type = ?");
            params.add(type.trim().toUpperCase());
        }
        Long total = jdbc.queryForObject("SELECT COUNT(*) FROM inventory_movements m" + where, Long.class, params.toArray());
        List<Object> qParams = new ArrayList<>(params);
        qParams.add(safeSize);
        qParams.add((safePage - 1) * safeSize);

        List<StockMovementRowDto> items = jdbc.query("""
                SELECT m.id, m.created_at, m.movement_type, m.stock_type, m.product_id,
                       COALESCE(p.name, 'Vỏ ' || b.name || ' ' || m.cylinder_weight_kg || 'kg') AS item_name,
                       COALESCE(p.unit, 'vỏ') AS unit, m.quantity_delta, m.reference_type, m.reference_id,
                       u.full_name AS actor_name, m.note
                FROM inventory_movements m
                JOIN users u ON u.id = m.created_by
                LEFT JOIN products p ON p.id = m.product_id
                LEFT JOIN brands b ON b.id = m.brand_id
                """ + where + " ORDER BY m.created_at DESC LIMIT ? OFFSET ?",
                (rs, rowNum) -> new StockMovementRowDto(
                        rs.getObject("id", UUID.class),
                        rs.getTimestamp("created_at").toInstant(),
                        rs.getString("movement_type"),
                        rs.getString("stock_type"),
                        rs.getObject("product_id", UUID.class),
                        rs.getString("item_name"),
                        rs.getString("unit"),
                        rs.getLong("quantity_delta"),
                        rs.getString("reference_type"),
                        rs.getObject("reference_id", UUID.class),
                        rs.getString("actor_name"),
                        rs.getString("note")),
                qParams.toArray());
        return new PageResponse<>(items, total == null ? 0 : total, safePage, safeSize);
    }

    /** Trừ/cộng tồn bình đầy/hàng hóa — tuyệt đối không cho tồn âm. */
    public long applyFullDelta(UUID warehouseId, UUID productId, long delta) {
        jdbc.update("""
                INSERT INTO inventory_balances (warehouse_id, product_id, full_quantity)
                VALUES (?, ?, 0) ON CONFLICT (warehouse_id, product_id) DO NOTHING
                """, warehouseId, productId);
        Long current = jdbc.queryForObject(
                "SELECT full_quantity FROM inventory_balances WHERE warehouse_id = ? AND product_id = ? FOR UPDATE",
                Long.class, warehouseId, productId);
        long next = (current == null ? 0L : current) + delta;
        if (next < 0) {
            throw new BusinessException(HttpStatus.CONFLICT, "STOCK_NEGATIVE", "Tồn kho không đủ hoặc không được âm");
        }
        jdbc.update("UPDATE inventory_balances SET full_quantity = ?, updated_at = now(), version = version + 1 WHERE warehouse_id = ? AND product_id = ?",
                next, warehouseId, productId);
        return next;
    }

    /** Trừ/cộng tồn vỏ rỗng theo (warehouse, brand, weight) — tuyệt đối không cho tồn âm. */
    public long applyEmptyDelta(UUID warehouseId, UUID brandId, BigDecimal weightKg, long delta) {
        jdbc.update("""
                INSERT INTO empty_shell_balances (warehouse_id, brand_id, cylinder_weight_kg, quantity_on_hand)
                VALUES (?, ?, ?, 0) ON CONFLICT (warehouse_id, brand_id, cylinder_weight_kg) DO NOTHING
                """, warehouseId, brandId, weightKg);
        Long current = jdbc.queryForObject(
                "SELECT quantity_on_hand FROM empty_shell_balances WHERE warehouse_id = ? AND brand_id = ? AND cylinder_weight_kg = ? FOR UPDATE",
                Long.class, warehouseId, brandId, weightKg);
        long next = (current == null ? 0L : current) + delta;
        if (next < 0) {
            throw new BusinessException(HttpStatus.CONFLICT, "STOCK_NEGATIVE", "Tồn vỏ rỗng không đủ hoặc không được âm");
        }
        jdbc.update("""
                UPDATE empty_shell_balances
                SET quantity_on_hand = ?, updated_at = now(), version = version + 1
                WHERE warehouse_id = ? AND brand_id = ? AND cylinder_weight_kg = ?
                """, next, warehouseId, brandId, weightKg);
        return next;
    }

    private ProductStockTarget findTarget(UUID productId) {
        List<ProductStockTarget> list = jdbc.query("""
                SELECT p.id, p.name, b.name AS brand_name, p.unit, p.has_shell, p.brand_id, p.cylinder_weight_kg, c.warehouse_id
                FROM products p
                JOIN product_categories c ON c.id = p.category_id
                JOIN brands b ON b.id = p.brand_id
                WHERE p.id = ?
                """,
                (rs, rowNum) -> new ProductStockTarget(
                        rs.getObject("id", UUID.class),
                        rs.getString("name"),
                        rs.getString("brand_name"),
                        rs.getString("unit"),
                        rs.getBoolean("has_shell"),
                        rs.getObject("brand_id", UUID.class),
                        rs.getBigDecimal("cylinder_weight_kg"),
                        rs.getObject("warehouse_id", UUID.class)),
                productId);
        if (list.isEmpty()) throw new ResourceNotFoundException("Không tìm thấy sản phẩm");
        return list.getFirst();
    }

    private long currentFull(ProductStockTarget t) {
        List<Long> r = jdbc.query("SELECT full_quantity FROM inventory_balances WHERE warehouse_id = ? AND product_id = ?",
                (rs, rowNum) -> rs.getLong(1), t.warehouseId(), t.productId());
        return r.isEmpty() ? 0L : r.getFirst();
    }

    private long currentEmpty(ProductStockTarget t) {
        if (!t.hasShell() || t.cylinderWeightKg() == null) return 0L;
        List<Long> r = jdbc.query(
                "SELECT quantity_on_hand FROM empty_shell_balances WHERE warehouse_id = ? AND brand_id = ? AND cylinder_weight_kg = ?",
                (rs, rowNum) -> rs.getLong(1), t.warehouseId(), t.brandId(), t.cylinderWeightKg());
        return r.isEmpty() ? 0L : r.getFirst();
    }

    private static String buildNote(String reference, String note) {
        String r = reference == null ? "" : reference.trim();
        String n = note == null ? "" : note.trim();
        if (r.isEmpty() && n.isEmpty()) return null;
        if (r.isEmpty()) return n;
        if (n.isEmpty()) return "Chứng từ: " + r;
        return "Chứng từ: " + r + " — " + n;
    }

    private record ProductStockTarget(UUID productId, String name, String brandName, String unit, boolean hasShell,
                                      UUID brandId, BigDecimal cylinderWeightKg, UUID warehouseId) {
    }

    public record InventoryItemDto(
            UUID productId, String code, String name, String brand, String category, String categoryName,
            String warehouseCode, String warehouseName, String unit, boolean hasShell,
            long fullQuantity, Long emptyShells, long minStock
    ) {
    }

    public record InventoryOverviewDto(List<InventoryItemDto> items) {
    }

    public record ReceiveLineInput(@NotNull UUID productId, @Min(1) long quantity) {
    }

    public record ReceiveStockRequest(
            @NotEmpty List<@Valid ReceiveLineInput> lines,
            @Size(max = 100) String reference,
            @Size(max = 255) String note
    ) {
    }

    public record AdjustStockRequest(
            @NotNull UUID productId,
            @NotBlank String bucket,
            long delta,
            @NotBlank @Size(min = 5, max = 255) String reason
    ) {
    }

    public record StockMovementDto(
            UUID id, Instant occurredAt, String type, UUID productId, String productName, String unit,
            boolean hasShell, long fullDelta, long emptyDelta, long fullAfter, Long emptyAfter,
            String reference, String note
    ) {
    }

    public record StockMovementRowDto(
            UUID id, Instant occurredAt, String movementType, String stockType, UUID productId,
            String itemName, String unit, long quantityDelta, String referenceType, UUID referenceId,
            String actorName, String note
    ) {
    }
}
