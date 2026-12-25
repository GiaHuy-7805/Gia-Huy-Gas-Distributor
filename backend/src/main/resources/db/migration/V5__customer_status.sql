-- =====================================================================
-- V5__customer_status.sql
-- Bổ sung trạng thái hoạt động (HOAT_DONG / NGUNG) cho khách hàng
-- =====================================================================

ALTER TABLE customers
    ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE;
