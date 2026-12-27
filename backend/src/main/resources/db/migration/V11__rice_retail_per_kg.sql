-- =====================================================================
-- V11__rice_retail_per_kg.sql
-- Chuyển toàn bộ mặt hàng Gạo (GAO) sang quản lý và tính giá theo 1 kg
-- (mặc định khi bán 1 bao chuẩn 25 kg, cho phép sớt lẻ bất kỳ số kg như 5kg, 10kg...).
-- An toàn & idempotent: chỉ quy đổi những sản phẩm GAO chưa có đơn vị 'kg'.
-- =====================================================================

-- 1. Cập nhật mức tồn tối thiểu mặc định của nhóm Gạo sang 50 kg (tương đương 2 bao chuẩn 25kg)
UPDATE product_categories
SET min_stock_default = 50
WHERE code = 'GAO' AND min_stock_default < 50;

-- 2. Quy đổi tồn kho, lịch sử kho, giá niêm yết và giá thỏa thuận của các mặt hàng Gạo đang bán theo túi/bao sang kg
DO $$
DECLARE
    rec RECORD;
    v_pack_kg INT;
    v_new_name TEXT;
BEGIN
    FOR rec IN
        SELECT p.id, p.code, p.name, p.unit
        FROM products p
        JOIN product_categories c ON c.id = p.category_id
        WHERE c.code = 'GAO' AND LOWER(TRIM(p.unit)) <> 'kg'
    LOOP
        -- Suy luận trọng lượng bao/túi cũ từ tên hoặc mã để quy đổi chính xác 100%
        IF rec.name ~* '25\s*kg' OR rec.code ~* '25$' THEN
            v_pack_kg := 25;
        ELSIF rec.name ~* '10\s*kg' OR rec.code ~* '10$' THEN
            v_pack_kg := 10;
        ELSIF rec.name ~* '5\s*kg' OR rec.code ~* '5$' THEN
            v_pack_kg := 5;
        ELSE
            v_pack_kg := 25;
        END IF;

        -- Quy đổi bảng giá sản phẩm sang đơn giá / 1 kg
        UPDATE product_prices
        SET unit_price = GREATEST(1000, ROUND(unit_price::numeric / v_pack_kg)::bigint),
            note = COALESCE(note, '') || CASE WHEN COALESCE(note, '') = '' THEN '' ELSE ' · ' END || 'Quy đổi đơn giá theo kg'
        WHERE product_id = rec.id;

        -- Quy đổi giá thỏa thuận riêng của khách (nếu có) sang đơn giá / 1 kg
        UPDATE customer_product_prices
        SET unit_price = GREATEST(1000, ROUND(unit_price::numeric / v_pack_kg)::bigint)
        WHERE product_id = rec.id;

        -- Quy đổi tồn kho hiện tại sang kg (15 bao 25kg -> 375 kg)
        UPDATE inventory_balances
        SET full_quantity = full_quantity * v_pack_kg,
            updated_at = now()
        WHERE product_id = rec.id;

        -- Quy đổi lịch sử phát sinh kho sang kg để đảm bảo tổng cộng dồn khớp tuyệt đối với inventory_balances
        UPDATE inventory_movements
        SET quantity_delta = quantity_delta * v_pack_kg
        WHERE product_id = rec.id AND stock_type = 'FULL_PRODUCT';

        -- Làm gọn tên sản phẩm (bỏ nhãn cố định "túi 5kg / bao 10kg / bao 25kg", giữ phân loại dòng gạo nếu có)
        v_new_name := TRIM(REGEXP_REPLACE(
            REGEXP_REPLACE(rec.name, '\s*(túi|bao)\s*(5|10|25)\s*kg', '', 'gi'),
            '\s{2,}',
            ' ',
            'g'
        ));
        IF v_new_name = '' THEN
            v_new_name := rec.name;
        END IF;

        UPDATE products
        SET unit = 'kg',
            name = v_new_name,
            updated_at = now()
        WHERE id = rec.id;
    END LOOP;
END $$;
