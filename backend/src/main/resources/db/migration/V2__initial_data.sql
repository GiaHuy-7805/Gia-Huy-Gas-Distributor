-- =====================================================================
-- V2__initial_data.sql — Dữ liệu khởi tạo bắt buộc của hệ thống
-- Chốt 2026-12-21. Chỉ chứa dữ liệu CẤU HÌNH/HỆ THỐNG bắt buộc.
-- KHÔNG chứa dữ liệu nghiệp vụ giả lập (brands/products/customers thật
-- sẽ nhập qua giao diện sau khi hệ thống chạy).
-- Hash mật khẩu admin là hash đã được cung cấp trong bộ seed; test đăng nhập sẽ xác minh lại.
-- =====================================================================

-- ---------- Roles ----------
INSERT INTO roles (code, name, description) VALUES
    ('ADMIN',   'Quản trị viên', 'Chủ cửa hàng, toàn quyền'),
    ('MANAGER', 'Quản lý',       'Điều hành bán hàng, kho, khách hàng, công nợ, báo cáo');

-- ---------- Permissions (đầy đủ, theo permission-matrix.md đã chốt) ----------
INSERT INTO permissions (code, name, module) VALUES
    ('USER_READ',             'Xem người dùng',                               'user'),
    ('USER_WRITE',            'Thêm, sửa, khóa tài khoản',                    'user'),
    ('SETTING_READ',          'Xem thông số hệ thống',                        'setting'),
    ('SETTING_WRITE',         'Sửa thông số hệ thống (hạn mức nợ chung...)',  'setting'),
    ('STORE_PROFILE_READ',    'Xem thông tin cửa hàng, mẫu hóa đơn',          'setting'),
    ('STORE_PROFILE_WRITE',   'Sửa thông tin cửa hàng, mẫu hóa đơn',          'setting'),
    ('SHELL_PRICE_READ',      'Xem bảng giá vỏ (8 ô) và lịch sử',             'setting'),
    ('SHELL_PRICE_WRITE',     'Sửa bảng giá vỏ (8 ô)',                        'setting'),
    ('PRICE_READ',            'Xem bảng giá sản phẩm, lịch sử giá',           'price'),
    ('PRICE_WRITE',           'Đổi giá bán mặc định sản phẩm',                'price'),
    ('CUSTOMER_PRICE_READ',   'Xem giá thỏa thuận theo khách',                'price'),
    ('CUSTOMER_PRICE_WRITE',  'Đổi giá thỏa thuận theo khách',                'price'),
    ('CATALOG_READ',          'Xem Thương hiệu & Loại hàng, sản phẩm',         'catalog'),
    ('CATEGORY_WRITE',        'Tạo/sửa/xóa loại hàng và gán kho (ADMIN)',     'catalog'),
    ('BRAND_WRITE',           'Tạo/sửa thương hiệu',                          'catalog'),
    ('BRAND_DELETE',          'Xóa thương hiệu (ADMIN)',                      'catalog'),
    ('PRODUCT_WRITE',         'Tạo/sửa sản phẩm',                             'catalog'),
    ('PRODUCT_DELETE',        'Xóa sản phẩm (ADMIN)',                         'catalog'),
    ('CUSTOMER_READ',         'Xem khách hàng',                               'customer'),
    ('CUSTOMER_WRITE',        'Thêm, sửa thông tin khách hàng',               'customer'),
    ('CUSTOMER_DEBT_MODE_WRITE','Gán chế độ kỳ nợ THEO_KY (ADMIN)',          'customer'),
    ('INVENTORY_READ',        'Xem tồn kho',                                  'inventory'),
    ('INVENTORY_WRITE',       'Nhập kho, điều chỉnh kho',                     'inventory'),
    ('SHELL_READ',            'Xem vỏ bình đang mượn',                        'shell'),
    ('SHELL_WRITE',           'Xác nhận vỏ (COLLECTED/BORROWED/BUYBACK)',     'shell'),
    ('DELIVERY_PERSON_READ',  'Xem danh sách người giao hàng',                'delivery'),
    ('DELIVERY_PERSON_WRITE', 'Thêm, sửa người giao hàng',                    'delivery'),
    ('DELIVERY_ASSIGN',       'Phân công người giao',                         'delivery'),
    ('ORDER_READ',            'Xem đơn hàng',                                 'order'),
    ('ORDER_WRITE',           'Lập, sửa đơn hàng',                            'order'),
    ('ORDER_CANCEL',          'Hủy đơn hàng (chỉ khi còn DRAFT)',             'order'),
    ('PAYMENT_READ',          'Xem thanh toán, công nợ',                      'payment'),
    ('PAYMENT_WRITE',         'Xác nhận tiền, ghi nợ, thu nợ',                'payment'),
    ('INVOICE_READ',          'Xem hóa đơn',                                  'invoice'),
    ('INVOICE_PRINT',         'Xuất, in hóa đơn',                             'invoice'),
    ('REPORT_READ',           'Xem báo cáo doanh thu, tồn kho',               'report'),
    ('AUDIT_READ',            'Xem nhật ký thao tác',                         'audit'),
    ('NOTIFICATION_READ',     'Xem thông báo nhắc nợ, tồn kho',               'notification');

-- ---------- Role permissions ----------
-- ADMIN: toàn bộ quyền
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r CROSS JOIN permissions p WHERE r.code = 'ADMIN';

-- MANAGER: không có USER_WRITE, SETTING_WRITE, STORE_PROFILE_WRITE, SHELL_PRICE_WRITE, PRICE_WRITE,
-- CATEGORY_WRITE, BRAND_DELETE, PRODUCT_DELETE, CUSTOMER_DEBT_MODE_WRITE, DELIVERY_PERSON_WRITE, AUDIT_READ
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r JOIN permissions p ON p.code IN (
    'USER_READ','SETTING_READ','STORE_PROFILE_READ','SHELL_PRICE_READ',
    'PRICE_READ','CUSTOMER_PRICE_READ','CUSTOMER_PRICE_WRITE',
    'CATALOG_READ','BRAND_WRITE','PRODUCT_WRITE','CUSTOMER_READ','CUSTOMER_WRITE',
    'INVENTORY_READ','INVENTORY_WRITE','SHELL_READ','SHELL_WRITE',
    'DELIVERY_PERSON_READ','DELIVERY_ASSIGN',
    'ORDER_READ','ORDER_WRITE','ORDER_CANCEL',
    'PAYMENT_READ','PAYMENT_WRITE','INVOICE_READ','INVOICE_PRINT',
    'REPORT_READ','NOTIFICATION_READ')
WHERE r.code = 'MANAGER';

-- ---------- Tài khoản ADMIN mặc định ----------
-- Hash bcrypt được giữ từ seed hiện tại; test đăng nhập phải xác minh sau khi chạy migration.
INSERT INTO users (username, password_hash, full_name, status, must_change_password)
VALUES ('admin', '$2a$10$jk44wkkL/gub7q3fhbk22.ICqFe801zrPk7lfpLWUu9pI2nWnpPDi', 'Quản trị viên', 'ACTIVE', TRUE);

INSERT INTO user_roles (user_id, role_id)
SELECT u.id, r.id FROM users u CROSS JOIN roles r WHERE u.username = 'admin' AND r.code = 'ADMIN';

-- ---------- Kho: đúng 3 kho cố định theo loại hàng ----------
INSERT INTO warehouses (code, name) VALUES
    ('WH-GAS',  'Kho Gas'),
    ('WH-GAO',  'Kho Gạo'),
    ('WH-NUOC', 'Kho Nước');

-- ---------- Loại hàng: gán cố định kho theo đúng chốt (Gas lớn + Gas nhỏ dùng chung kho gas) ----------
INSERT INTO product_categories (code, name, warehouse_id, min_stock_default)
SELECT 'GAS_LON', 'Gas lớn', w.id, 10 FROM warehouses w WHERE w.code = 'WH-GAS'
UNION ALL
SELECT 'GAS_NHO', 'Gas nhỏ', w.id, 10 FROM warehouses w WHERE w.code = 'WH-GAS'
UNION ALL
SELECT 'GAO', 'Gạo', w.id, 10 FROM warehouses w WHERE w.code = 'WH-GAO'
UNION ALL
SELECT 'NUOC', 'Nước', w.id, 10 FROM warehouses w WHERE w.code = 'WH-NUOC';

-- ---------- Giá vỏ: 8 vị trí cấu hình, chưa tự đặt số tiền ----------
-- ADMIN nhập giá thật trước khi bật quy trình tính vỏ.
INSERT INTO shell_price_settings (cylinder_weight_kg, price_type, amount, updated_by)
SELECT v.weight, v.price_type, NULL, u.id
FROM (VALUES
    (12, 'SELL_TO_CUSTOMER'),
    (45, 'SELL_TO_CUSTOMER'),
    (12, 'BUYBACK_SAME_BRAND_NEW'),
    (45, 'BUYBACK_SAME_BRAND_NEW'),
    (12, 'BUYBACK_SAME_BRAND_USED'),
    (45, 'BUYBACK_SAME_BRAND_USED'),
    (12, 'BUYBACK_OTHER_BRAND'),
    (45, 'BUYBACK_OTHER_BRAND')
) AS v(weight, price_type)
CROSS JOIN (SELECT id FROM users WHERE username = 'admin') AS u;

-- ---------- Cài đặt hệ thống: hạn mức nợ chung = 1.000.000đ (đã chốt) ----------
INSERT INTO system_settings (key, value, updated_by)
SELECT 'default_credit_limit', '1000000'::jsonb, u.id FROM users u WHERE u.username = 'admin';

-- ---------- Thông tin cửa hàng (thật, đã chốt — MST là số GIẢ, cần thay khi có MST thật) ----------
INSERT INTO store_profile (id, name, address, phone, tax_code, tax_code_is_placeholder, paper_size, updated_by)
SELECT 1, 'Đại lý Gas Gia Huy', '18/1 Cầu Bè, phường Tây Nha Trang', '02583891018 - 02583894959',
       '0000000000', TRUE, -- mã giả placeholder theo yêu cầu che thông tin; phải thay trước khi phát hành chứng từ thật
       'A5', u.id
FROM users u WHERE u.username = 'admin';