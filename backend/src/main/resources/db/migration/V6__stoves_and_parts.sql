-- =====================================================================
-- V6__stoves_and_parts.sql
-- Bổ sung 2 loại hàng Bếp gas (BEP_GAS) và Linh kiện bếp gas (LINH_KIEN_BEP)
-- cùng bảng ánh xạ tương thích linh kiện riêng / dùng chung theo từng dòng bếp.
-- =====================================================================

INSERT INTO product_categories (code, name, warehouse_id, min_stock_default)
SELECT 'BEP_GAS', 'Bếp gas', w.id, 3
FROM warehouses w WHERE w.code = 'WH-GAS'
ON CONFLICT (code) DO NOTHING;

INSERT INTO product_categories (code, name, warehouse_id, min_stock_default)
SELECT 'LINH_KIEN_BEP', 'Linh kiện bếp gas', w.id, 10
FROM warehouses w WHERE w.code = 'WH-GAS'
ON CONFLICT (code) DO NOTHING;

CREATE TABLE IF NOT EXISTS stove_part_compatibilities (
    id                UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
    stove_product_id  UUID         REFERENCES products (id) ON DELETE CASCADE,
    part_product_id   UUID         NOT NULL REFERENCES products (id) ON DELETE CASCADE,
    is_universal      BOOLEAN      NOT NULL DEFAULT FALSE,
    part_role         VARCHAR(40)  NOT NULL DEFAULT 'KHAC',
    note              VARCHAR(255),
    created_at        TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CONSTRAINT ck_spc_universal_or_stove CHECK (
        (is_universal = TRUE AND stove_product_id IS NULL)
        OR
        (is_universal = FALSE AND stove_product_id IS NOT NULL)
    ),
    CONSTRAINT ck_spc_part_role CHECK (
        part_role IN ('MAM_CHIA_LUA', 'DIEU_BEP', 'KIENG_BEP', 'NUT_VAN', 'VAN_DAY_GAS', 'DANH_LUA', 'KHAC')
    )
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_spc_stove_part
    ON stove_part_compatibilities (stove_product_id, part_product_id)
    WHERE stove_product_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_spc_universal_part
    ON stove_part_compatibilities (part_product_id)
    WHERE is_universal = TRUE;

CREATE INDEX IF NOT EXISTS idx_spc_part ON stove_part_compatibilities (part_product_id);
CREATE INDEX IF NOT EXISTS idx_spc_stove ON stove_part_compatibilities (stove_product_id);
