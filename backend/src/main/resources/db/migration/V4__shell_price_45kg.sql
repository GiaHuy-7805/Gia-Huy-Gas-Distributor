WITH new(price_type, old_amount, new_amount) AS (VALUES
  ('SELL_TO_CUSTOMER', 250000, 1500000),
  ('BUYBACK_SAME_BRAND_NEW', 1500000, 1200000),
  ('BUYBACK_SAME_BRAND_USED', 1200000, 1000000),
  ('BUYBACK_OTHER_BRAND', 1000000, 800000)),
upd AS (
  UPDATE shell_price_settings s SET amount = n.new_amount, updated_at = now()
  FROM new n
  WHERE s.cylinder_weight_kg = 45 AND s.price_type = n.price_type AND s.amount = n.old_amount
  RETURNING s.price_type, s.cylinder_weight_kg, n.old_amount, n.new_amount, s.updated_by)
INSERT INTO shell_price_history (price_type, cylinder_weight_kg, old_amount, new_amount, changed_by, note)
SELECT price_type, cylinder_weight_kg, old_amount, new_amount, updated_by, 'Chủ cửa hàng đính chính giá vỏ 45kg' FROM upd;
