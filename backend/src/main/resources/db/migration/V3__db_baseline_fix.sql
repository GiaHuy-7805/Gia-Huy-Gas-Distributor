-- =====================================================================
-- V3__db_baseline_fix.sql (TASK DB-01)
-- Viết thành migration mới, không sửa V1/V2: chưa xác minh được
-- flyway_schema_history của database đang dùng.
-- =====================================================================

-- ---------- Giá vỏ đã chốt (VND). Chỉ điền ô còn NULL ----------
UPDATE shell_price_settings s
SET amount = v.amount, updated_at = now()
FROM (VALUES
    (12, 'SELL_TO_CUSTOMER',         250000),
    (45, 'SELL_TO_CUSTOMER',         250000),
    (12, 'BUYBACK_SAME_BRAND_NEW',   150000),
    (45, 'BUYBACK_SAME_BRAND_NEW',  1500000),
    (12, 'BUYBACK_SAME_BRAND_USED',  120000),
    (45, 'BUYBACK_SAME_BRAND_USED', 1200000),
    (12, 'BUYBACK_OTHER_BRAND',      100000),
    (45, 'BUYBACK_OTHER_BRAND',     1000000)
) AS v(weight, price_type, amount)
WHERE s.cylinder_weight_kg = v.weight AND s.price_type = v.price_type AND s.amount IS NULL;

-- ---------- Cửa hàng trả lại khách ----------
ALTER TABLE orders
    DROP CONSTRAINT ck_orders_no_shell_cash_surplus,
    DROP CONSTRAINT ck_orders_total_formula,
    ADD COLUMN store_payout_amount       BIGINT NOT NULL DEFAULT 0,
    ADD COLUMN store_payout_confirmed_by UUID REFERENCES users (id) ON DELETE RESTRICT,
    ADD COLUMN store_payout_confirmed_at TIMESTAMPTZ;

-- Đơn cũ không thể có tiền trả lại (ràng buộc vừa bỏ đã chặn) nên mặc định 0 là đúng.
ALTER TABLE orders
    ADD CONSTRAINT ck_orders_total_formula CHECK (
        total_amount = GREATEST(goods_amount + shell_charge_amount - shell_buyback_credit_amount, 0)),
    ADD CONSTRAINT ck_orders_store_payout_formula CHECK (
        store_payout_amount = GREATEST(shell_buyback_credit_amount - goods_amount - shell_charge_amount, 0)),
    ADD CONSTRAINT ck_orders_payout_confirmation_pair CHECK (
        (store_payout_confirmed_by IS NULL) = (store_payout_confirmed_at IS NULL)),
    ADD CONSTRAINT ck_orders_payout_confirmation_amount CHECK (
        store_payout_confirmed_by IS NULL OR store_payout_amount > 0),
    ADD CONSTRAINT ck_orders_completed_payout_confirmed CHECK (
        order_status <> 'COMPLETED' OR store_payout_amount = 0 OR store_payout_confirmed_by IS NOT NULL);

ALTER TABLE invoice_revisions
    ADD COLUMN store_payout_amount BIGINT NOT NULL DEFAULT 0,
    ADD CONSTRAINT ck_invoice_revisions_store_payout CHECK (store_payout_amount >= 0);

-- ---------- Nhắc nợ ----------
INSERT INTO system_settings (key, value, updated_by)
SELECT 'debt_reminder_days', '3'::jsonb, id FROM users WHERE username = 'admin'
ON CONFLICT (key) DO NOTHING;

-- ---------- Tra khách theo số điện thoại (không UNIQUE) ----------
CREATE INDEX idx_customers_phone ON customers (phone);
