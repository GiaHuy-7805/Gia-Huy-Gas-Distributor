package com.giahuygas.setting;

import com.giahuygas.audit.AuditService;
import com.giahuygas.common.BusinessException;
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
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
public class SettingService {

    private final JdbcTemplate jdbc;
    private final AuditService auditService;

    public SettingService(JdbcTemplate jdbc, AuditService auditService) {
        this.jdbc = jdbc;
        this.auditService = auditService;
    }

    /* -------------------------------- Store profile -------------------------------- */

    @Transactional(readOnly = true)
    public StoreProfileDto getStoreProfile() {
        return jdbc.queryForObject("""
                SELECT name, address, phone, tax_code, tax_code_is_placeholder, invoice_footer, paper_size
                FROM store_profile WHERE id = 1
                """,
                (rs, rowNum) -> new StoreProfileDto(
                        rs.getString("name"),
                        rs.getString("address"),
                        orEmpty(rs.getString("phone")),
                        orEmpty(rs.getString("tax_code")),
                        rs.getBoolean("tax_code_is_placeholder"),
                        orEmpty(rs.getString("invoice_footer")),
                        rs.getString("paper_size")
                ));
    }

    @Transactional
    public StoreProfileDto saveStoreProfile(StoreProfileRequest req, UUID actorId) {
        StoreProfileDto before = getStoreProfile();
        String taxCode = blankToNull(req.taxCode());
        boolean isPlaceholder = taxCode == null || "0000000000".equals(taxCode);
        jdbc.update("""
                UPDATE store_profile
                SET name = ?, address = ?, phone = ?, tax_code = ?, tax_code_is_placeholder = ?,
                    invoice_footer = ?, paper_size = ?, updated_by = ?, updated_at = now(), version = version + 1
                WHERE id = 1
                """,
                req.name().trim(), req.address().trim(), blankToNull(req.phone()), taxCode, isPlaceholder,
                blankToNull(req.invoiceFooter()), req.paperSize().trim(), actorId);
        StoreProfileDto after = getStoreProfile();
        auditService.record(actorId, "STORE_PROFILE_UPDATE", "store_profile", "1", before, after);
        return after;
    }

    /* -------------------------------- Shell pricing & system params -------------------------------- */

    @Transactional(readOnly = true)
    public ShellPricingDto getShellPricing() {
        Map<String, Long> map = new LinkedHashMap<>();
        jdbc.query("SELECT cylinder_weight_kg, price_type, amount FROM shell_price_settings", rs -> {
            int weight = rs.getBigDecimal("cylinder_weight_kg").intValue();
            String type = rs.getString("price_type");
            long amount = rs.getLong("amount");
            map.put(type + ":" + weight, rs.wasNull() ? 0L : amount);
        });
        return new ShellPricingDto(
                new ShellSizePriceDto(map.getOrDefault("SELL_TO_CUSTOMER:12", 250_000L), map.getOrDefault("SELL_TO_CUSTOMER:45", 1_500_000L)),
                new ShellBuybackPriceDto(
                        new ShellSizePriceDto(map.getOrDefault("BUYBACK_SAME_BRAND_NEW:12", 150_000L), map.getOrDefault("BUYBACK_SAME_BRAND_NEW:45", 1_200_000L)),
                        new ShellSizePriceDto(map.getOrDefault("BUYBACK_SAME_BRAND_USED:12", 120_000L), map.getOrDefault("BUYBACK_SAME_BRAND_USED:45", 1_000_000L)),
                        new ShellSizePriceDto(map.getOrDefault("BUYBACK_OTHER_BRAND:12", 100_000L), map.getOrDefault("BUYBACK_OTHER_BRAND:45", 800_000L))
                )
        );
    }

    @Transactional(readOnly = true)
    public SystemParametersDto getSystemParameters() {
        long defaultDebtLimit = readLongSetting("default_credit_limit", 1_000_000L);
        int debtReminderDays = (int) readLongSetting("debt_reminder_days", 3L);
        List<CategoryMinStockDto> minStocks = jdbc.query("""
                SELECT id, name, min_stock_default FROM product_categories WHERE is_active = TRUE ORDER BY name
                """,
                (rs, rowNum) -> new CategoryMinStockDto(
                        rs.getObject("id", UUID.class),
                        rs.getString("name"),
                        rs.getLong("min_stock_default")));
        return new SystemParametersDto(defaultDebtLimit, 30, debtReminderDays, minStocks, getShellPricing());
    }

    @Transactional
    public SystemParametersDto saveSystemParameters(SystemParametersRequest req, UUID actorId) {
        long oldLimit = readLongSetting("default_credit_limit", 1_000_000L);
        if (req.defaultDebtLimit() != oldLimit) {
            upsertJsonSetting("default_credit_limit", String.valueOf(req.defaultDebtLimit()), actorId);
            jdbc.update("""
                    INSERT INTO credit_limit_history (old_amount, new_amount, changed_by, note)
                    VALUES (?, ?, ?, 'Cập nhật hạn mức nợ chung từ Cài đặt')
                    """, oldLimit, req.defaultDebtLimit(), actorId);
        }
        upsertJsonSetting("debt_reminder_days", String.valueOf(req.debtReminderDays()), actorId);

        if (req.minStockByCategory() != null) {
            for (CategoryMinStockInput item : req.minStockByCategory()) {
                jdbc.update("UPDATE product_categories SET min_stock_default = ?, updated_at = now(), version = version + 1 WHERE id = ?",
                        item.minQuantity(), item.categoryId());
            }
        }
        if (req.shellPricing() != null) {
            saveShellPricing(req.shellPricing(), actorId);
        }
        auditService.record(actorId, "SYSTEM_PARAMETERS_UPDATE", "system_settings", "global", null, req);
        return getSystemParameters();
    }

    @Transactional
    public ShellPricingDto saveShellPricing(ShellPricingDto req, UUID actorId) {
        updateShellCell(12, "SELL_TO_CUSTOMER", req.salePrice().NHO(), actorId);
        updateShellCell(45, "SELL_TO_CUSTOMER", req.salePrice().LON(), actorId);
        updateShellCell(12, "BUYBACK_SAME_BRAND_NEW", req.buyback().CUNG_HANG_MOI().NHO(), actorId);
        updateShellCell(45, "BUYBACK_SAME_BRAND_NEW", req.buyback().CUNG_HANG_MOI().LON(), actorId);
        updateShellCell(12, "BUYBACK_SAME_BRAND_USED", req.buyback().CUNG_HANG_CU().NHO(), actorId);
        updateShellCell(45, "BUYBACK_SAME_BRAND_USED", req.buyback().CUNG_HANG_CU().LON(), actorId);
        updateShellCell(12, "BUYBACK_OTHER_BRAND", req.buyback().KHAC_HANG().NHO(), actorId);
        updateShellCell(45, "BUYBACK_OTHER_BRAND", req.buyback().KHAC_HANG().LON(), actorId);
        return getShellPricing();
    }

    /* -------------------------------- Delivery persons -------------------------------- */

    @Transactional(readOnly = true)
    public List<DeliveryPersonDto> listDeliveryPersons(boolean activeOnly) {
        String sql = activeOnly
                ? "SELECT id, code, full_name, phone, is_active FROM delivery_persons WHERE is_active = TRUE ORDER BY full_name"
                : "SELECT id, code, full_name, phone, is_active FROM delivery_persons ORDER BY is_active DESC, full_name";
        return jdbc.query(sql, (rs, rowNum) -> new DeliveryPersonDto(
                rs.getObject("id", UUID.class),
                rs.getString("full_name"),
                rs.getBoolean("is_active") ? "DANG_LAM" : "DA_NGHI",
                rs.getString("phone")
        ));
    }

    @Transactional
    public DeliveryPersonDto createDeliveryPerson(DeliveryPersonRequest req, UUID actorId) {
        UUID id = jdbc.queryForObject("""
                INSERT INTO delivery_persons (full_name, phone, is_active)
                VALUES (?, ?, TRUE) RETURNING id
                """, UUID.class, req.fullName().trim(), blankToNull(req.phone()));
        auditService.record(actorId, "DELIVERY_PERSON_CREATE", "delivery_person", String.valueOf(id), null, req);
        return findDeliveryPerson(id);
    }

    @Transactional
    public DeliveryPersonDto updateDeliveryPerson(UUID id, DeliveryPersonRequest req, UUID actorId) {
        DeliveryPersonDto before = findDeliveryPerson(id);
        jdbc.update("UPDATE delivery_persons SET full_name = ?, phone = ?, updated_at = now(), version = version + 1 WHERE id = ?",
                req.fullName().trim(), blankToNull(req.phone()), id);
        DeliveryPersonDto after = findDeliveryPerson(id);
        auditService.record(actorId, "DELIVERY_PERSON_UPDATE", "delivery_person", id.toString(), before, after);
        return after;
    }

    @Transactional
    public DeliveryPersonDto setDeliveryPersonStatus(UUID id, String status, UUID actorId) {
        DeliveryPersonDto before = findDeliveryPerson(id);
        boolean active = "DANG_LAM".equalsIgnoreCase(status);
        jdbc.update("UPDATE delivery_persons SET is_active = ?, updated_at = now(), version = version + 1 WHERE id = ?", active, id);
        DeliveryPersonDto after = findDeliveryPerson(id);
        auditService.record(actorId, "DELIVERY_PERSON_STATUS", "delivery_person", id.toString(), before, after);
        return after;
    }

    private DeliveryPersonDto findDeliveryPerson(UUID id) {
        List<DeliveryPersonDto> list = jdbc.query(
                "SELECT id, full_name, phone, is_active FROM delivery_persons WHERE id = ?",
                (rs, rowNum) -> new DeliveryPersonDto(
                        rs.getObject("id", UUID.class),
                        rs.getString("full_name"),
                        rs.getBoolean("is_active") ? "DANG_LAM" : "DA_NGHI",
                        rs.getString("phone")),
                id);
        if (list.isEmpty()) throw new ResourceNotFoundException("Không tìm thấy người giao hàng");
        return list.getFirst();
    }

    private void updateShellCell(int weightKg, String priceType, long newAmount, UUID actorId) {
        if (newAmount <= 0) {
            throw new BusinessException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", "Giá vỏ phải lớn hơn 0");
        }
        List<Long> existing = jdbc.query(
                "SELECT amount FROM shell_price_settings WHERE cylinder_weight_kg = ? AND price_type = ?",
                (rs, rowNum) -> {
                    long v = rs.getLong("amount");
                    return rs.wasNull() ? null : v;
                },
                BigDecimal.valueOf(weightKg), priceType);
        Long oldAmount = existing.isEmpty() ? null : existing.getFirst();
        if (oldAmount != null && oldAmount == newAmount) return;

        jdbc.update("""
                INSERT INTO shell_price_settings (cylinder_weight_kg, price_type, amount, updated_by, updated_at)
                VALUES (?, ?, ?, ?, now())
                ON CONFLICT (cylinder_weight_kg, price_type)
                DO UPDATE SET amount = EXCLUDED.amount, updated_by = EXCLUDED.updated_by, updated_at = now()
                """, BigDecimal.valueOf(weightKg), priceType, newAmount, actorId);
        jdbc.update("""
                INSERT INTO shell_price_history (price_type, cylinder_weight_kg, old_amount, new_amount, changed_by, note)
                VALUES (?, ?, ?, ?, ?, 'Cập nhật từ Cài đặt')
                """, priceType, BigDecimal.valueOf(weightKg), oldAmount, newAmount, actorId);
    }

    private long readLongSetting(String key, long fallback) {
        List<String> rows = jdbc.query("SELECT value::text FROM system_settings WHERE key = ?",
                (rs, rowNum) -> rs.getString(1), key);
        if (rows.isEmpty() || rows.getFirst() == null) return fallback;
        try {
            return Long.parseLong(rows.getFirst().replace("\"", "").trim());
        } catch (NumberFormatException e) {
            return fallback;
        }
    }

    private void upsertJsonSetting(String key, String jsonValue, UUID actorId) {
        jdbc.update("""
                INSERT INTO system_settings (key, value, updated_by, updated_at)
                VALUES (?, CAST(? AS jsonb), ?, now())
                ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_by = EXCLUDED.updated_by, updated_at = now()
                """, key, jsonValue, actorId);
    }

    private static String orEmpty(String s) {
        return s == null ? "" : s;
    }

    private static String blankToNull(String s) {
        return s == null || s.isBlank() ? null : s.trim();
    }

    public record StoreProfileDto(String name, String address, String phone, String taxCode,
                                  boolean taxCodeIsPlaceholder, String invoiceFooter, String paperSize) {
    }

    public record StoreProfileRequest(
            @NotBlank @Size(max = 150) String name,
            @NotBlank @Size(max = 255) String address,
            @Size(max = 50) String phone,
            @Size(max = 30) String taxCode,
            String invoiceFooter,
            @NotBlank @Size(max = 10) String paperSize
    ) {
    }

    public record ShellSizePriceDto(@Min(1) long NHO, @Min(1) long LON) {
    }

    public record ShellBuybackPriceDto(
            @NotNull ShellSizePriceDto CUNG_HANG_MOI,
            @NotNull ShellSizePriceDto CUNG_HANG_CU,
            @NotNull ShellSizePriceDto KHAC_HANG
    ) {
    }

    public record ShellPricingDto(@NotNull ShellSizePriceDto salePrice, @NotNull ShellBuybackPriceDto buyback) {
    }

    public record CategoryMinStockDto(UUID categoryId, String categoryName, long minQuantity) {
    }

    public record CategoryMinStockInput(@NotNull UUID categoryId, @Min(0) long minQuantity) {
    }

    public record SystemParametersDto(
            long defaultDebtLimit,
            int defaultDebtCycleDays,
            int debtReminderDays,
            List<CategoryMinStockDto> minStockByCategory,
            ShellPricingDto shellPricing
    ) {
    }

    public record SystemParametersRequest(
            @Min(0) long defaultDebtLimit,
            @Min(1) int debtReminderDays,
            List<CategoryMinStockInput> minStockByCategory,
            ShellPricingDto shellPricing
    ) {
    }

    public record DeliveryPersonDto(UUID id, String fullName, String status, String phone) {
    }

    public record DeliveryPersonRequest(@NotBlank @Size(max = 150) String fullName, @Size(max = 20) String phone) {
    }

    public record DeliveryPersonStatusRequest(@NotBlank String status) {
    }
}
