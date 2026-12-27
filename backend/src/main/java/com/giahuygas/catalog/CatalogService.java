package com.giahuygas.catalog;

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

import java.math.BigDecimal;
import java.sql.Date;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
public class CatalogService {

    private static final ZoneId VN_ZONE = ZoneId.of("Asia/Ho_Chi_Minh");

    private final JdbcTemplate jdbc;
    private final AuditService auditService;

    public CatalogService(JdbcTemplate jdbc, AuditService auditService) {
        this.jdbc = jdbc;
        this.auditService = auditService;
    }

    /* -------------------------------- Warehouses -------------------------------- */

    @Transactional(readOnly = true)
    public List<WarehouseDto> listWarehouses() {
        return jdbc.query("""
                SELECT id, code, name, address, is_active FROM warehouses ORDER BY code
                """,
                (rs, rowNum) -> new WarehouseDto(
                        rs.getObject("id", UUID.class),
                        rs.getString("code"),
                        rs.getString("name"),
                        rs.getString("address"),
                        rs.getBoolean("is_active")));
    }

    /* -------------------------------- Categories -------------------------------- */

    @Transactional(readOnly = true)
    public PageResponse<CategoryDto> listCategories(String search, String status, int page, int pageSize) {
        int safePage = Math.max(1, page);
        int safeSize = Math.min(Math.max(1, pageSize), 100);
        StringBuilder where = new StringBuilder(" WHERE 1=1");
        List<Object> params = new ArrayList<>();
        if (search != null && !search.isBlank()) {
            where.append(" AND (LOWER(c.code) LIKE ? OR LOWER(c.name) LIKE ?)");
            String like = "%" + search.trim().toLowerCase() + "%";
            params.add(like);
            params.add(like);
        }
        if ("ACTIVE".equalsIgnoreCase(status)) where.append(" AND c.is_active = TRUE");
        else if ("INACTIVE".equalsIgnoreCase(status)) where.append(" AND c.is_active = FALSE");

        Long total = jdbc.queryForObject("SELECT COUNT(*) FROM product_categories c" + where, Long.class, params.toArray());
        List<Object> qParams = new ArrayList<>(params);
        qParams.add(safeSize);
        qParams.add((safePage - 1) * safeSize);

        List<CategoryDto> items = jdbc.query("""
                SELECT c.id, c.code, c.name, c.warehouse_id, w.code AS warehouse_code, w.name AS warehouse_name,
                       c.min_stock_default, c.is_active, c.updated_at,
                       (SELECT COUNT(*) FROM products p WHERE p.category_id = c.id) AS product_count
                FROM product_categories c
                JOIN warehouses w ON w.id = c.warehouse_id
                """ + where + " ORDER BY c.name LIMIT ? OFFSET ?",
                (rs, rowNum) -> new CategoryDto(
                        rs.getObject("id", UUID.class),
                        rs.getString("code"),
                        rs.getString("name"),
                        rs.getObject("warehouse_id", UUID.class),
                        rs.getString("warehouse_code"),
                        rs.getString("warehouse_name"),
                        rs.getLong("min_stock_default"),
                        rs.getBoolean("is_active") ? "ACTIVE" : "INACTIVE",
                        rs.getLong("product_count"),
                        rs.getTimestamp("updated_at").toInstant()),
                qParams.toArray());
        return new PageResponse<>(items, total == null ? 0 : total, safePage, safeSize);
    }

    @Transactional
    public CategoryDto createCategory(CategoryRequest req, UUID actorId) {
        UUID warehouseId = resolveWarehouseId(req.warehouseId(), req.warehouseCode());
        UUID id = jdbc.queryForObject("""
                INSERT INTO product_categories (code, name, warehouse_id, min_stock_default, is_active)
                VALUES (?, ?, ?, ?, ?) RETURNING id
                """, UUID.class,
                req.code().trim().toUpperCase(),
                req.name().trim(),
                warehouseId,
                req.minStockDefault() == null ? 10L : req.minStockDefault(),
                !"INACTIVE".equalsIgnoreCase(req.status()));
        auditService.record(actorId, "CATEGORY_CREATE", "product_category", String.valueOf(id), null, req);
        return getCategory(id);
    }

    @Transactional
    public CategoryDto updateCategory(UUID id, CategoryRequest req, UUID actorId) {
        CategoryDto current = getCategory(id);
        String nextCode = req.code().trim().toUpperCase();
        if (current.productCount() > 0 && !current.code().equals(nextCode)) {
            throw new BusinessException(HttpStatus.CONFLICT, "IN_USE", "Không đổi mã vì đang có sản phẩm sử dụng loại hàng này");
        }
        if (req.warehouseId() != null && !req.warehouseId().equals(current.warehouseId())) {
            throw new BusinessException(HttpStatus.CONFLICT, "WAREHOUSE_LOCKED", "Kho của loại hàng được gắn cố định, không đổi được");
        }
        jdbc.update("""
                UPDATE product_categories
                SET code = ?, name = ?, min_stock_default = ?, is_active = ?, updated_at = now(), version = version + 1
                WHERE id = ?
                """, nextCode, req.name().trim(),
                req.minStockDefault() == null ? current.minStockDefault() : req.minStockDefault(),
                !"INACTIVE".equalsIgnoreCase(req.status()), id);
        CategoryDto after = getCategory(id);
        auditService.record(actorId, "CATEGORY_UPDATE", "product_category", id.toString(), current, after);
        return after;
    }

    @Transactional
    public void deleteCategory(UUID id, UUID actorId) {
        CategoryDto current = getCategory(id);
        if (current.productCount() > 0) {
            throw new BusinessException(HttpStatus.CONFLICT, "IN_USE", "Không thể xóa loại hàng đang có sản phẩm sử dụng");
        }
        jdbc.update("DELETE FROM product_categories WHERE id = ?", id);
        auditService.record(actorId, "CATEGORY_DELETE", "product_category", id.toString(), current, null);
    }

    /* -------------------------------- Brands -------------------------------- */

    @Transactional(readOnly = true)
    public PageResponse<BrandDto> listBrands(String search, String status, int page, int pageSize) {
        int safePage = Math.max(1, page);
        int safeSize = Math.min(Math.max(1, pageSize), 100);
        StringBuilder where = new StringBuilder(" WHERE 1=1");
        List<Object> params = new ArrayList<>();
        if (search != null && !search.isBlank()) {
            where.append(" AND (LOWER(b.code) LIKE ? OR LOWER(b.name) LIKE ? OR LOWER(COALESCE(b.description,'')) LIKE ?)");
            String like = "%" + search.trim().toLowerCase() + "%";
            params.add(like);
            params.add(like);
            params.add(like);
        }
        if ("ACTIVE".equalsIgnoreCase(status)) where.append(" AND b.is_active = TRUE");
        else if ("INACTIVE".equalsIgnoreCase(status)) where.append(" AND b.is_active = FALSE");

        Long total = jdbc.queryForObject("SELECT COUNT(*) FROM brands b" + where, Long.class, params.toArray());
        List<Object> qParams = new ArrayList<>(params);
        qParams.add(safeSize);
        qParams.add((safePage - 1) * safeSize);

        List<BrandDto> items = jdbc.query("""
                SELECT b.id, b.code, b.name, COALESCE(b.description,'') AS description, b.is_active, b.updated_at,
                       (SELECT COUNT(*) FROM products p WHERE p.brand_id = b.id) AS product_count
                FROM brands b
                """ + where + " ORDER BY b.name LIMIT ? OFFSET ?",
                (rs, rowNum) -> new BrandDto(
                        rs.getObject("id", UUID.class),
                        rs.getString("code"),
                        rs.getString("name"),
                        rs.getString("description"),
                        rs.getBoolean("is_active") ? "ACTIVE" : "INACTIVE",
                        rs.getLong("product_count"),
                        rs.getTimestamp("updated_at").toInstant()),
                qParams.toArray());
        return new PageResponse<>(items, total == null ? 0 : total, safePage, safeSize);
    }

    @Transactional
    public BrandDto createBrand(BrandRequest req, UUID actorId) {
        UUID id = jdbc.queryForObject("""
                INSERT INTO brands (code, name, description, is_active)
                VALUES (?, ?, ?, ?) RETURNING id
                """, UUID.class,
                req.code().trim().toUpperCase(), req.name().trim(),
                blankToNull(req.description()), !"INACTIVE".equalsIgnoreCase(req.status()));
        auditService.record(actorId, "BRAND_CREATE", "brand", String.valueOf(id), null, req);
        return getBrand(id);
    }

    @Transactional
    public BrandDto updateBrand(UUID id, BrandRequest req, UUID actorId) {
        BrandDto current = getBrand(id);
        String nextCode = req.code().trim().toUpperCase();
        if (current.productCount() > 0 && !current.code().equals(nextCode)) {
            throw new BusinessException(HttpStatus.CONFLICT, "IN_USE", "Không đổi mã vì đang có sản phẩm sử dụng thương hiệu này");
        }
        jdbc.update("""
                UPDATE brands SET code = ?, name = ?, description = ?, is_active = ?, updated_at = now(), version = version + 1
                WHERE id = ?
                """, nextCode, req.name().trim(), blankToNull(req.description()), !"INACTIVE".equalsIgnoreCase(req.status()), id);
        BrandDto after = getBrand(id);
        auditService.record(actorId, "BRAND_UPDATE", "brand", id.toString(), current, after);
        return after;
    }

    @Transactional
    public void deleteBrand(UUID id, UUID actorId) {
        BrandDto current = getBrand(id);
        if (current.productCount() > 0) {
            throw new BusinessException(HttpStatus.CONFLICT, "IN_USE", "Không thể xóa thương hiệu đang có sản phẩm sử dụng");
        }
        jdbc.update("DELETE FROM brands WHERE id = ?", id);
        auditService.record(actorId, "BRAND_DELETE", "brand", id.toString(), current, null);
    }

    /* -------------------------------- Products & Prices -------------------------------- */

    @Transactional(readOnly = true)
    public PageResponse<ProductSummaryDto> listProducts(String search, UUID categoryId, UUID brandId,
                                                        Boolean hasShell, String status, int page, int pageSize) {
        int safePage = Math.max(1, page);
        int safeSize = Math.min(Math.max(1, pageSize), 100);
        StringBuilder where = new StringBuilder(" WHERE 1=1");
        List<Object> params = new ArrayList<>();
        if (search != null && !search.isBlank()) {
            String[] tokens = search.trim().toLowerCase(java.util.Locale.ROOT).split("\\s+");
            for (String token : tokens) {
                if (token.isBlank()) continue;
                where.append(" AND (LOWER(p.code) LIKE ? OR LOWER(p.name) LIKE ? OR LOWER(b.name) LIKE ? OR LOWER(c.name) LIKE ?)");
                String like = "%" + token + "%";
                params.add(like);
                params.add(like);
                params.add(like);
                params.add(like);
            }
            if (isGasOnlySearch(search)) {
                where.append(" AND (c.code IN ('GAS_NHO', 'GAS_LON') OR p.has_shell = TRUE)");
            }
        }
        if (categoryId != null) {
            where.append(" AND p.category_id = ?");
            params.add(categoryId);
        }
        if (brandId != null) {
            where.append(" AND p.brand_id = ?");
            params.add(brandId);
        }
        if (hasShell != null) {
            where.append(" AND p.has_shell = ?");
            params.add(hasShell);
        }
        if ("DANG_KINH_DOANH".equalsIgnoreCase(status) || "ACTIVE".equalsIgnoreCase(status)) {
            where.append(" AND p.is_active = TRUE");
        } else if ("NGUNG_KINH_DOANH".equalsIgnoreCase(status) || "INACTIVE".equalsIgnoreCase(status)) {
            where.append(" AND p.is_active = FALSE");
        }

        Long total = jdbc.queryForObject("""
                SELECT COUNT(*) FROM products p
                JOIN product_categories c ON c.id = p.category_id
                JOIN brands b ON b.id = p.brand_id
                """ + where, Long.class, params.toArray());

        LocalDate today = LocalDate.now(VN_ZONE);
        List<Object> qParams = new ArrayList<>();
        qParams.add(Date.valueOf(today));
        qParams.add(Date.valueOf(today));
        qParams.add(Date.valueOf(today));
        qParams.addAll(params);
        qParams.add(safeSize);
        qParams.add((safePage - 1) * safeSize);

        List<ProductSummaryDto> items = jdbc.query("""
                SELECT p.id, p.code, p.name, p.category_id, c.code AS category_code, c.name AS category_name,
                       p.brand_id, b.name AS brand_name, p.unit, p.has_shell, p.cylinder_weight_kg, p.is_active,
                       p.image_url,
                       c.min_stock_default,
                       COALESCE(ib.full_quantity, 0) AS full_quantity,
                       CASE WHEN p.has_shell THEN COALESCE(esb.quantity_on_hand, 0) ELSE NULL END AS empty_quantity,
                       (SELECT pp.unit_price FROM product_prices pp
                        WHERE pp.product_id = p.id AND pp.effective_from <= ?
                          AND (pp.effective_to IS NULL OR pp.effective_to > ?)
                        ORDER BY pp.effective_from DESC LIMIT 1) AS current_price,
                       (SELECT pp.unit_price FROM product_prices pp
                        WHERE pp.product_id = p.id AND pp.effective_from > ?
                        ORDER BY pp.effective_from ASC LIMIT 1) AS next_price
                FROM products p
                JOIN product_categories c ON c.id = p.category_id
                JOIN brands b ON b.id = p.brand_id
                LEFT JOIN inventory_balances ib ON ib.warehouse_id = c.warehouse_id AND ib.product_id = p.id
                LEFT JOIN empty_shell_balances esb ON esb.warehouse_id = c.warehouse_id
                     AND esb.brand_id = p.brand_id AND esb.cylinder_weight_kg = p.cylinder_weight_kg
                """ + where + "\n" + """
                ORDER BY
                  CASE c.code
                    WHEN 'GAS_NHO' THEN 1
                    WHEN 'GAS_LON' THEN 2
                    WHEN 'NUOC' THEN 3
                    WHEN 'GAO' THEN 4
                    WHEN 'BEP_GAS' THEN 5
                    WHEN 'LINH_KIEN_BEP' THEN 6
                    ELSE 7
                  END,
                  p.name ASC
                LIMIT ? OFFSET ?""",
                (rs, rowNum) -> {
                    long cp = rs.getLong("current_price");
                    Long currentPrice = rs.wasNull() ? null : cp;
                    long np = rs.getLong("next_price");
                    Long nextPrice = rs.wasNull() ? null : np;
                    long empty = rs.getLong("empty_quantity");
                    Long emptyQty = rs.wasNull() ? null : empty;
                    BigDecimal weight = rs.getBigDecimal("cylinder_weight_kg");
                    return new ProductSummaryDto(
                            rs.getObject("id", UUID.class),
                            rs.getString("code"),
                            rs.getString("name"),
                            rs.getObject("category_id", UUID.class),
                            rs.getString("category_code"),
                            rs.getString("category_name"),
                            rs.getObject("brand_id", UUID.class),
                            rs.getString("brand_name"),
                            rs.getString("unit"),
                            rs.getBoolean("has_shell"),
                            weight == null ? null : weight.intValue(),
                            rs.getBoolean("is_active") ? "DANG_KINH_DOANH" : "NGUNG_KINH_DOANH",
                            currentPrice,
                            nextPrice,
                            rs.getLong("min_stock_default"),
                            rs.getLong("full_quantity"),
                            emptyQty,
                            rs.getString("image_url"));
                },
                qParams.toArray());
        return new PageResponse<>(items, total == null ? 0 : total, safePage, safeSize);
    }

    @Transactional(readOnly = true)
    public ProductDetailDto getProduct(UUID id) {
        LocalDate today = LocalDate.now(VN_ZONE);
        List<ProductDetailDto> list = jdbc.query("""
                SELECT p.id, p.code, p.name, p.category_id, c.code AS category_code, c.name AS category_name,
                       p.brand_id, b.name AS brand_name, p.unit, p.has_shell, p.cylinder_weight_kg,
                       COALESCE(p.description, '') AS description, p.image_url, p.is_active, c.min_stock_default,
                       COALESCE(ib.full_quantity, 0) AS full_quantity,
                       CASE WHEN p.has_shell THEN COALESCE(esb.quantity_on_hand, 0) ELSE NULL END AS empty_quantity,
                       EXISTS(SELECT 1 FROM order_items oi WHERE oi.product_id = p.id)
                         OR EXISTS(SELECT 1 FROM inventory_movements im WHERE im.product_id = p.id) AS has_transactions,
                       p.created_at, p.updated_at
                FROM products p
                JOIN product_categories c ON c.id = p.category_id
                JOIN brands b ON b.id = p.brand_id
                LEFT JOIN inventory_balances ib ON ib.warehouse_id = c.warehouse_id AND ib.product_id = p.id
                LEFT JOIN empty_shell_balances esb ON esb.warehouse_id = c.warehouse_id
                     AND esb.brand_id = p.brand_id AND esb.cylinder_weight_kg = p.cylinder_weight_kg
                WHERE p.id = ?
                """,
                (rs, rowNum) -> {
                    List<PriceEntryDto> history = listPrices(id);
                    Long currentPrice = history.stream()
                            .filter(e -> !e.validFrom().isAfter(today) && (e.validTo() == null || e.validTo().isAfter(today)))
                            .map(PriceEntryDto::price).findFirst().orElse(null);
                    long empty = rs.getLong("empty_quantity");
                    Long emptyQty = rs.wasNull() ? null : empty;
                    BigDecimal weight = rs.getBigDecimal("cylinder_weight_kg");
                    return new ProductDetailDto(
                            rs.getObject("id", UUID.class),
                            rs.getString("code"),
                            rs.getString("name"),
                            rs.getObject("category_id", UUID.class),
                            rs.getString("category_code"),
                            rs.getString("category_name"),
                            rs.getObject("brand_id", UUID.class),
                            rs.getString("brand_name"),
                            rs.getString("unit"),
                            rs.getBoolean("has_shell"),
                            weight == null ? null : weight.intValue(),
                            rs.getString("description"),
                            rs.getString("image_url"),
                            rs.getBoolean("is_active") ? "DANG_KINH_DOANH" : "NGUNG_KINH_DOANH",
                            currentPrice,
                            rs.getLong("min_stock_default"),
                            rs.getLong("full_quantity"),
                            emptyQty,
                            rs.getBoolean("has_transactions"),
                            history,
                            rs.getTimestamp("created_at").toInstant(),
                            rs.getTimestamp("updated_at").toInstant());
                },
                id);
        if (list.isEmpty()) throw new ResourceNotFoundException("Không tìm thấy sản phẩm");
        return list.getFirst();
    }

    @Transactional
    public ProductDetailDto createProduct(CreateProductRequest req, UUID actorId) {
        BigDecimal weight = resolveCylinderWeight(req.hasContainer(), req.cylinderWeightKg(), req.categoryId());
        UUID id = jdbc.queryForObject("""
                INSERT INTO products (code, name, category_id, brand_id, unit, has_shell, cylinder_weight_kg, description, image_url, is_active)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING id
                """, UUID.class,
                req.code().trim(), req.name().trim(), req.categoryId(), req.brandId(), req.unit().trim(),
                req.hasContainer(), weight, blankToNull(req.description()), blankToNull(req.imageUrl()),
                !"NGUNG_KINH_DOANH".equalsIgnoreCase(req.status()));
        if (req.initialPrice() != null) {
            schedulePrice(id, req.initialPrice(), actorId);
        }
        auditService.record(actorId, "PRODUCT_CREATE", "product", String.valueOf(id), null,
                Map.of("code", req.code().trim(), "name", req.name().trim()));
        return getProduct(id);
    }

    @Transactional
    public ProductDetailDto updateProduct(UUID id, UpdateProductRequest req, UUID actorId) {
        ProductDetailDto current = getProduct(id);
        if (current.hasTransactions() && !current.code().equals(req.code().trim())) {
            throw new BusinessException(HttpStatus.CONFLICT, "PRODUCT_HAS_TRANSACTIONS", "Sản phẩm đã có giao dịch, không đổi được mã");
        }
        if (current.hasTransactions() && current.hasContainer() != req.hasContainer()) {
            throw new BusinessException(HttpStatus.CONFLICT, "PRODUCT_HAS_TRANSACTIONS", "Sản phẩm đã có giao dịch, không đổi được cờ có vỏ");
        }
        BigDecimal weight = resolveCylinderWeight(req.hasContainer(), req.cylinderWeightKg(), req.categoryId());
        jdbc.update("""
                UPDATE products
                SET code = ?, name = ?, category_id = ?, brand_id = ?, unit = ?, has_shell = ?,
                    cylinder_weight_kg = ?, description = ?, image_url = ?, is_active = ?, updated_at = now(), version = version + 1
                WHERE id = ?
                """, req.code().trim(), req.name().trim(), req.categoryId(), req.brandId(), req.unit().trim(),
                req.hasContainer(), weight, blankToNull(req.description()), blankToNull(req.imageUrl()),
                !"NGUNG_KINH_DOANH".equalsIgnoreCase(req.status()), id);
        ProductDetailDto after = getProduct(id);
        auditService.record(actorId, "PRODUCT_UPDATE", "product", id.toString(), Map.of("name", current.name()), Map.of("name", after.name()));
        return after;
    }

    @Transactional
    public ProductDetailDto setProductStatus(UUID id, String status, UUID actorId) {
        ProductDetailDto current = getProduct(id);
        boolean active = !"NGUNG_KINH_DOANH".equalsIgnoreCase(status) && !"INACTIVE".equalsIgnoreCase(status);
        jdbc.update("UPDATE products SET is_active = ?, updated_at = now(), version = version + 1 WHERE id = ?", active, id);
        auditService.record(actorId, "PRODUCT_STATUS", "product", id.toString(), current.status(), active ? "DANG_KINH_DOANH" : "NGUNG_KINH_DOANH");
        return getProduct(id);
    }

    @Transactional(readOnly = true)
    public List<PriceEntryDto> listPrices(UUID productId) {
        return jdbc.query("""
                SELECT pp.id, pp.unit_price, pp.effective_from, pp.effective_to, pp.created_at,
                       u.full_name AS created_by, COALESCE(pp.note, '') AS note
                FROM product_prices pp
                JOIN users u ON u.id = pp.created_by
                WHERE pp.product_id = ?
                ORDER BY pp.effective_from DESC
                """,
                (rs, rowNum) -> new PriceEntryDto(
                        rs.getObject("id", UUID.class),
                        rs.getLong("unit_price"),
                        rs.getDate("effective_from").toLocalDate(),
                        rs.getDate("effective_to") == null ? null : rs.getDate("effective_to").toLocalDate(),
                        rs.getTimestamp("created_at").toInstant(),
                        rs.getString("created_by"),
                        rs.getString("note")),
                productId);
    }

    @Transactional
    public ProductDetailDto schedulePrice(UUID productId, SchedulePriceRequest req, UUID actorId) {
        LocalDate today = LocalDate.now(VN_ZONE);
        if (req.validFrom().isBefore(today)) {
            throw new BusinessException("PAST_EFFECTIVE_DATE", "Ngày áp dụng không được ở quá khứ");
        }
        // Đóng mức giá đang mở trước ngày hiệu lực mới (effective_to = validFrom vì daterange là [from, to))
        jdbc.update("""
                UPDATE product_prices
                SET effective_to = ?
                WHERE product_id = ? AND effective_to IS NULL AND effective_from < ?
                """, Date.valueOf(req.validFrom()), productId, Date.valueOf(req.validFrom()));
        jdbc.update("""
                INSERT INTO product_prices (product_id, unit_price, effective_from, effective_to, created_by, note)
                VALUES (?, ?, ?, NULL, ?, ?)
                """, productId, req.price(), Date.valueOf(req.validFrom()), actorId, blankToNull(req.note()));
        auditService.record(actorId, "PRODUCT_PRICE_SCHEDULE", "product", productId.toString(), null, req);
        return getProduct(productId);
    }

    @Transactional
    public void deleteProduct(UUID id, UUID actorId) {
        ProductDetailDto current = getProduct(id);
        if (current.hasTransactions()) {
            throw new BusinessException(HttpStatus.CONFLICT, "PRODUCT_HAS_TRANSACTIONS",
                    "Sản phẩm đã có giao dịch nên không thể xóa. Hãy chuyển sang ngừng kinh doanh.");
        }
        jdbc.update("DELETE FROM products WHERE id = ?", id);
        auditService.record(actorId, "PRODUCT_DELETE", "product", id.toString(), Map.of("code", current.code()), null);
    }

    private CategoryDto getCategory(UUID id) {
        List<CategoryDto> list = jdbc.query("""
                SELECT c.id, c.code, c.name, c.warehouse_id, w.code AS warehouse_code, w.name AS warehouse_name,
                       c.min_stock_default, c.is_active, c.updated_at,
                       (SELECT COUNT(*) FROM products p WHERE p.category_id = c.id) AS product_count
                FROM product_categories c JOIN warehouses w ON w.id = c.warehouse_id WHERE c.id = ?
                """,
                (rs, rowNum) -> new CategoryDto(
                        rs.getObject("id", UUID.class), rs.getString("code"), rs.getString("name"),
                        rs.getObject("warehouse_id", UUID.class), rs.getString("warehouse_code"), rs.getString("warehouse_name"),
                        rs.getLong("min_stock_default"), rs.getBoolean("is_active") ? "ACTIVE" : "INACTIVE",
                        rs.getLong("product_count"), rs.getTimestamp("updated_at").toInstant()),
                id);
        if (list.isEmpty()) throw new ResourceNotFoundException("Không tìm thấy loại hàng");
        return list.getFirst();
    }

    private BrandDto getBrand(UUID id) {
        List<BrandDto> list = jdbc.query("""
                SELECT b.id, b.code, b.name, COALESCE(b.description,'') AS description, b.is_active, b.updated_at,
                       (SELECT COUNT(*) FROM products p WHERE p.brand_id = b.id) AS product_count
                FROM brands b WHERE b.id = ?
                """,
                (rs, rowNum) -> new BrandDto(
                        rs.getObject("id", UUID.class), rs.getString("code"), rs.getString("name"),
                        rs.getString("description"), rs.getBoolean("is_active") ? "ACTIVE" : "INACTIVE",
                        rs.getLong("product_count"), rs.getTimestamp("updated_at").toInstant()),
                id);
        if (list.isEmpty()) throw new ResourceNotFoundException("Không tìm thấy thương hiệu");
        return list.getFirst();
    }

    private UUID resolveWarehouseId(UUID warehouseId, String warehouseCode) {
        if (warehouseId != null) return warehouseId;
        if (warehouseCode == null || warehouseCode.isBlank()) {
            throw new BusinessException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", "Vui lòng chọn kho cho loại hàng");
        }
        String normalized = switch (warehouseCode.trim().toUpperCase()) {
            case "KHO_GAS", "WH-GAS" -> "WH-GAS";
            case "KHO_GAO", "WH-GAO" -> "WH-GAO";
            case "KHO_NUOC", "WH-NUOC" -> "WH-NUOC";
            default -> warehouseCode.trim().toUpperCase();
        };
        List<UUID> ids = jdbc.query("SELECT id FROM warehouses WHERE code = ?", (rs, rowNum) -> rs.getObject("id", UUID.class), normalized);
        if (ids.isEmpty()) throw new ResourceNotFoundException("Không tìm thấy kho: " + warehouseCode);
        return ids.getFirst();
    }

    private BigDecimal resolveCylinderWeight(boolean hasShell, Integer weightKg, UUID categoryId) {
        if (!hasShell) return null;
        if (weightKg != null) {
            if (weightKg != 12 && weightKg != 45) {
                throw new BusinessException("INVALID_CYLINDER_WEIGHT", "Kích cỡ bình gas chỉ nhận 12kg hoặc 45kg");
            }
            return BigDecimal.valueOf(weightKg);
        }
        List<String> codes = jdbc.query("SELECT code FROM product_categories WHERE id = ?", (rs, rowNum) -> rs.getString(1), categoryId);
        String code = codes.isEmpty() ? "" : codes.getFirst();
        return "GAS_LON".equalsIgnoreCase(code) ? BigDecimal.valueOf(45) : BigDecimal.valueOf(12);
    }

    private static String blankToNull(String s) {
        return s == null || s.isBlank() ? null : s.trim();
    }

    public record WarehouseDto(UUID id, String code, String name, String address, boolean active) {
    }

    public record CategoryDto(UUID id, String code, String name, UUID warehouseId, String warehouseCode, String warehouseName,
                              long minStockDefault, String status, long productCount, Instant updatedAt) {
    }

    public record CategoryRequest(
            @NotBlank @Size(max = 30) String code,
            @NotBlank @Size(max = 100) String name,
            UUID warehouseId,
            String warehouseCode,
            @Min(0) Long minStockDefault,
            String status
    ) {
    }

    public record BrandDto(UUID id, String code, String name, String description, String status, long productCount, Instant updatedAt) {
    }

    public record BrandRequest(
            @NotBlank @Size(max = 30) String code,
            @NotBlank @Size(max = 100) String name,
            @Size(max = 255) String description,
            String status
    ) {
    }

    public record PriceEntryDto(UUID id, long price, LocalDate validFrom, LocalDate validTo, Instant createdAt, String createdBy, String note) {
    }

    public record SchedulePriceRequest(@Min(1) long price, @NotNull LocalDate validFrom, @Size(max = 255) String note) {
    }

    public record ProductSummaryDto(
            UUID id, String code, String name, UUID categoryId, String categoryCode, String categoryName,
            UUID brandId, String brandName, String unit, boolean hasContainer, Integer cylinderWeightKg,
            String status, Long currentPrice, Long nextPrice, long effectiveMinStock, long stockFull, Long stockEmpty,
            String imageUrl
    ) {
    }

    public record ProductDetailDto(
            UUID id, String code, String name, UUID categoryId, String categoryCode, String categoryName,
            UUID brandId, String brandName, String unit, boolean hasContainer, Integer cylinderWeightKg,
            String description, String imageUrl, String status, Long currentPrice, long effectiveMinStock, long stockFull, Long stockEmpty,
            boolean hasTransactions, List<PriceEntryDto> priceHistory, Instant createdAt, Instant updatedAt
    ) {
    }

    public record CreateProductRequest(
            @NotBlank @Size(max = 40) String code,
            @NotBlank @Size(max = 150) String name,
            @NotNull UUID categoryId,
            @NotNull UUID brandId,
            @NotBlank @Size(max = 20) String unit,
            boolean hasContainer,
            Integer cylinderWeightKg,
            @Size(max = 500) String description,
            @Size(max = 600000) String imageUrl,
            String status,
            SchedulePriceRequest initialPrice
    ) {
    }

    public record UpdateProductRequest(
            @NotBlank @Size(max = 40) String code,
            @NotBlank @Size(max = 150) String name,
            @NotNull UUID categoryId,
            @NotNull UUID brandId,
            @NotBlank @Size(max = 20) String unit,
            boolean hasContainer,
            Integer cylinderWeightKg,
            @Size(max = 500) String description,
            @Size(max = 600000) String imageUrl,
            String status
    ) {
    }

    private static boolean isGasOnlySearch(String search) {
        if (search == null) return false;
        String q = java.text.Normalizer.normalize(search.trim().toLowerCase(java.util.Locale.ROOT), java.text.Normalizer.Form.NFD)
                .replaceAll("\\p{M}+", "")
                .replace('đ', 'd')
                .replaceAll("\\s+", " ");
        boolean startsWithGas = q.equals("gas")
                || q.startsWith("gas ")
                || q.startsWith("gas12")
                || q.startsWith("gas45")
                || q.startsWith("gas-");
        if (!startsWithGas) return false;
        return !(q.contains("bep")
                || q.contains("van")
                || q.contains("day")
                || q.contains("kieng")
                || q.contains("mam")
                || q.contains("dieu")
                || q.contains("nut")
                || q.contains("linh kien")
                || q.contains("danh lua")
                || q.contains("khay")
                || q.contains("phu kien"));
    }

    public record ProductStatusRequest(@NotBlank String status) {
    }
}
