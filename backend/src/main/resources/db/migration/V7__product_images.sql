-- =====================================================================
-- V7__product_images.sql
-- Bổ sung cột lưu hình ảnh sản phẩm (URL tĩnh /images/products/... hoặc ảnh tải lên)
-- =====================================================================

ALTER TABLE products
    ADD COLUMN IF NOT EXISTS image_url TEXT;
