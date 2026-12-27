-- =====================================================================
-- V10__rename_bep_gas_to_bep.sql
-- Đổi tên loại hàng và tên sản phẩm "Bếp gas" -> "Bếp", "Linh kiện bếp gas" -> "Linh kiện bếp"
-- để đồng nhất nghiệp vụ đại lý chuyên gas và tránh tìm "gas" lẫn sang bếp.
-- =====================================================================

UPDATE product_categories
SET name = 'Bếp'
WHERE code = 'BEP_GAS' AND name = 'Bếp gas';

UPDATE product_categories
SET name = 'Linh kiện bếp'
WHERE code = 'LINH_KIEN_BEP' AND name = 'Linh kiện bếp gas';

UPDATE products
SET
    name = REPLACE(REPLACE(REPLACE(REPLACE(name, 'Bếp gas ', 'Bếp '), 'bếp gas ', 'bếp '), 'Bếp gas', 'Bếp'), 'bếp gas', 'bếp'),
    description = CASE
        WHEN description IS NULL THEN NULL
        ELSE REPLACE(REPLACE(REPLACE(REPLACE(description, 'Bếp gas ', 'Bếp '), 'bếp gas ', 'bếp '), 'Bếp gas', 'Bếp'), 'bếp gas', 'bếp')
    END,
    updated_at = now()
WHERE name ILIKE '%bếp gas%'
   OR COALESCE(description, '') ILIKE '%bếp gas%';

UPDATE brands
SET description = REPLACE(REPLACE(REPLACE(REPLACE(description, 'Bếp gas ', 'Bếp '), 'bếp gas ', 'bếp '), 'Bếp gas', 'Bếp'), 'bếp gas', 'bếp')
WHERE COALESCE(description, '') ILIKE '%bếp gas%';
