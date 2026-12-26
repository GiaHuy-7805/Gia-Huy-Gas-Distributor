package com.giahuygas.catalog;

import com.giahuygas.audit.AuditService;
import com.giahuygas.common.BusinessException;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.sql.Date;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

@Service
public class StoveService {

    private static final ZoneId VN_ZONE = ZoneId.of("Asia/Ho_Chi_Minh");
    private static final Set<String> VALID_ROLES = Set.of(
            "MAM_CHIA_LUA", "DIEU_BEP", "KIENG_BEP", "NUT_VAN", "VAN_DAY_GAS", "DANH_LUA", "KHAC");

    private final JdbcTemplate jdbc;
    private final AuditService auditService;

    public StoveService(JdbcTemplate jdbc, AuditService auditService) {
        this.jdbc = jdbc;
        this.auditService = auditService;
    }

    @Transactional(readOnly = true)
    public StoveCatalogDto getCatalog() {
        Date today = Date.valueOf(LocalDate.now(VN_ZONE));

        List<RawProduct> rawStoves = queryByCategoryCode("BEP_GAS", today);
        List<RawProduct> rawParts = queryByCategoryCode("LINH_KIEN_BEP", today);

        List<CompatRow> compatRows = jdbc.query("""
                SELECT spc.stove_product_id, spc.part_product_id, spc.is_universal, spc.part_role, COALESCE(spc.note, '') AS note
                FROM stove_part_compatibilities spc
                """,
                (rs, rowNum) -> new CompatRow(
                        rs.getObject("stove_product_id", UUID.class),
                        rs.getObject("part_product_id", UUID.class),
                        rs.getBoolean("is_universal"),
                        rs.getString("part_role"),
                        rs.getString("note")));

        Map<UUID, RawProduct> stoveById = new LinkedHashMap<>();
        for (RawProduct s : rawStoves) stoveById.put(s.id(), s);

        Map<UUID, RawProduct> partById = new LinkedHashMap<>();
        for (RawProduct p : rawParts) partById.put(p.id(), p);

        Map<UUID, Boolean> universalByPart = new LinkedHashMap<>();
        Map<UUID, String> roleByPart = new LinkedHashMap<>();
        Map<UUID, String> noteByPart = new LinkedHashMap<>();
        Map<UUID, List<UUID>> stovesByPart = new LinkedHashMap<>();
        Map<UUID, List<LinkedPartDto>> dedicatedPartsByStove = new LinkedHashMap<>();

        for (CompatRow c : compatRows) {
            if (!partById.containsKey(c.partProductId())) continue;
            roleByPart.putIfAbsent(c.partProductId(), c.partRole());
            if (!c.note().isBlank()) noteByPart.putIfAbsent(c.partProductId(), c.note());
            if (c.isUniversal()) {
                universalByPart.put(c.partProductId(), true);
            } else if (c.stoveProductId() != null && stoveById.containsKey(c.stoveProductId())) {
                stovesByPart.computeIfAbsent(c.partProductId(), k -> new ArrayList<>()).add(c.stoveProductId());
                RawProduct part = partById.get(c.partProductId());
                dedicatedPartsByStove.computeIfAbsent(c.stoveProductId(), k -> new ArrayList<>())
                        .add(new LinkedPartDto(
                                part.id(), part.code(), part.name(), part.brandName(), part.unit(),
                                part.currentPrice(), part.stockFull(), part.effectiveMinStock(),
                                part.status(), part.imageUrl(), c.partRole(), false, c.note()));
            }
        }

        long universalCount = rawParts.stream()
                .filter(p -> Boolean.TRUE.equals(universalByPart.get(p.id())))
                .count();

        List<StoveItemDto> stoves = rawStoves.stream().map(s -> new StoveItemDto(
                s.id(), s.code(), s.name(), s.brandId(), s.brandName(), s.unit(),
                s.currentPrice(), s.stockFull(), s.effectiveMinStock(), s.status(), s.description(), s.imageUrl(),
                dedicatedPartsByStove.getOrDefault(s.id(), List.of()),
                universalCount
        )).toList();

        List<SparePartItemDto> parts = rawParts.stream().map(p -> {
            boolean isUniversal = Boolean.TRUE.equals(universalByPart.get(p.id()));
            List<UUID> compatIds = stovesByPart.getOrDefault(p.id(), List.of());
            List<String> compatNames = compatIds.stream()
                    .map(stoveById::get)
                    .filter(s -> s != null)
                    .map(RawProduct::name)
                    .toList();
            return new SparePartItemDto(
                    p.id(), p.code(), p.name(), p.brandId(), p.brandName(), p.unit(),
                    p.currentPrice(), p.stockFull(), p.effectiveMinStock(), p.status(), p.description(), p.imageUrl(),
                    roleByPart.getOrDefault(p.id(), "KHAC"),
                    isUniversal,
                    noteByPart.getOrDefault(p.id(), ""),
                    compatIds,
                    compatNames);
        }).toList();

        return new StoveCatalogDto(stoves, parts);
    }

    @Transactional
    public StoveCatalogDto linkCompatibility(CompatibilityRequest req, UUID actorId) {
        String role = req.partRole() == null || req.partRole().isBlank() ? "KHAC" : req.partRole().trim().toUpperCase();
        if (!VALID_ROLES.contains(role)) {
            throw new BusinessException(HttpStatus.BAD_REQUEST, "INVALID_PART_ROLE", "Nhóm linh kiện không hợp lệ");
        }
        String note = req.note() == null ? null : req.note().trim();

        if (req.isUniversal()) {
            jdbc.update("""
                    INSERT INTO stove_part_compatibilities (stove_product_id, part_product_id, is_universal, part_role, note)
                    VALUES (NULL, ?, TRUE, ?, ?)
                    ON CONFLICT (part_product_id) WHERE is_universal = TRUE
                    DO UPDATE SET part_role = EXCLUDED.part_role, note = EXCLUDED.note
                    """, req.partProductId(), role, note);
        } else {
            if (req.stoveProductId() == null) {
                throw new BusinessException(HttpStatus.BAD_REQUEST, "STOVE_REQUIRED", "Vui lòng chọn dòng bếp tương thích hoặc đánh dấu dùng chung");
            }
            jdbc.update("""
                    INSERT INTO stove_part_compatibilities (stove_product_id, part_product_id, is_universal, part_role, note)
                    VALUES (?, ?, FALSE, ?, ?)
                    ON CONFLICT (stove_product_id, part_product_id) WHERE stove_product_id IS NOT NULL
                    DO UPDATE SET part_role = EXCLUDED.part_role, note = EXCLUDED.note
                    """, req.stoveProductId(), req.partProductId(), role, note);
        }

        auditService.record(actorId, "STOVE_PART_LINK", "product", req.partProductId().toString(), null, req);
        return getCatalog();
    }

    @Transactional
    public StoveCatalogDto unlinkCompatibility(UUID partProductId, UUID stoveProductId, boolean universal, UUID actorId) {
        if (universal) {
            jdbc.update("DELETE FROM stove_part_compatibilities WHERE part_product_id = ? AND is_universal = TRUE", partProductId);
        } else if (stoveProductId != null) {
            jdbc.update("DELETE FROM stove_part_compatibilities WHERE part_product_id = ? AND stove_product_id = ?", partProductId, stoveProductId);
        } else {
            throw new BusinessException(HttpStatus.BAD_REQUEST, "INVALID_UNLINK", "Cần chỉ rõ bếp cần gỡ hoặc gỡ cờ dùng chung");
        }
        auditService.record(actorId, "STOVE_PART_UNLINK", "product", partProductId.toString(),
                Map.of("stoveProductId", String.valueOf(stoveProductId), "universal", universal), null);
        return getCatalog();
    }

    private List<RawProduct> queryByCategoryCode(String categoryCode, Date today) {
        return jdbc.query("""
                SELECT p.id, p.code, p.name, p.brand_id, b.name AS brand_name, p.unit,
                       p.is_active, COALESCE(p.description, '') AS description, p.image_url,
                       c.min_stock_default AS effective_min_stock,
                       COALESCE(ib.full_quantity, 0) AS stock_full,
                       (SELECT pp.unit_price FROM product_prices pp
                        WHERE pp.product_id = p.id AND pp.effective_from <= ?
                          AND (pp.effective_to IS NULL OR pp.effective_to > ?)
                        ORDER BY pp.effective_from DESC LIMIT 1) AS current_price
                FROM products p
                JOIN product_categories c ON c.id = p.category_id
                JOIN brands b ON b.id = p.brand_id
                LEFT JOIN inventory_balances ib ON ib.warehouse_id = c.warehouse_id AND ib.product_id = p.id
                WHERE c.code = ?
                ORDER BY p.is_active DESC, b.name ASC, p.name ASC
                """,
                (rs, rowNum) -> {
                    long priceVal = rs.getLong("current_price");
                    Long currentPrice = rs.wasNull() ? null : priceVal;
                    return new RawProduct(
                            rs.getObject("id", UUID.class),
                            rs.getString("code"),
                            rs.getString("name"),
                            rs.getObject("brand_id", UUID.class),
                            rs.getString("brand_name"),
                            rs.getString("unit"),
                            currentPrice,
                            rs.getLong("stock_full"),
                            rs.getLong("effective_min_stock"),
                            rs.getBoolean("is_active") ? "DANG_KINH_DOANH" : "NGUNG_KINH_DOANH",
                            rs.getString("description"),
                            rs.getString("image_url"));
                },
                today, today, categoryCode);
    }

    /* -------------------------------- DTOs -------------------------------- */

    private record RawProduct(
            UUID id, String code, String name, UUID brandId, String brandName, String unit,
            Long currentPrice, long stockFull, long effectiveMinStock, String status, String description, String imageUrl
    ) {}

    private record CompatRow(UUID stoveProductId, UUID partProductId, boolean isUniversal, String partRole, String note) {}

    public record LinkedPartDto(
            UUID id, String code, String name, String brandName, String unit,
            Long currentPrice, long stockFull, long effectiveMinStock,
            String status, String imageUrl, String partRole, boolean isUniversal, String note
    ) {}

    public record StoveItemDto(
            UUID id, String code, String name, UUID brandId, String brandName, String unit,
            Long currentPrice, long stockFull, long effectiveMinStock, String status, String description, String imageUrl,
            List<LinkedPartDto> dedicatedParts, long universalPartCount
    ) {}

    public record SparePartItemDto(
            UUID id, String code, String name, UUID brandId, String brandName, String unit,
            Long currentPrice, long stockFull, long effectiveMinStock, String status, String description, String imageUrl,
            String partRole, boolean isUniversal, String note,
            List<UUID> compatibleStoveIds, List<String> compatibleStoveNames
    ) {}

    public record StoveCatalogDto(List<StoveItemDto> stoves, List<SparePartItemDto> parts) {}

    public record CompatibilityRequest(
            UUID stoveProductId,
            @NotNull UUID partProductId,
            boolean isUniversal,
            @Size(max = 40) String partRole,
            @Size(max = 255) String note
    ) {}
}
