-- V2: Dữ liệu khởi tạo - vai trò, quyền, tài khoản ADMIN mặc định.
-- Tài khoản mặc định: admin / Admin@123  (bắt buộc đổi mật khẩu ở lần đăng nhập đầu).

INSERT INTO roles (code, name, description) VALUES
    ('ADMIN',   'Quản trị viên',     'Chủ cửa hàng, toàn quyền'),
    ('MANAGER', 'Quản lý',           'Điều hành kho, khách hàng, công nợ, báo cáo'),
    ('STAFF',   'Nhân viên bán hàng','Lập đơn, thu tiền, in hóa đơn'),
    ('SHIPPER', 'Nhân viên giao hàng','Giao hàng, thu tiền, thu hồi vỏ');

INSERT INTO permissions (code, name, module) VALUES
    ('USER_READ',        'Xem người dùng, nhân viên',            'user'),
    ('USER_WRITE',       'Thêm, sửa, khóa, cho nghỉ việc',       'user'),
    ('SETTING_READ',     'Xem thông số hệ thống',                'setting'),
    ('SETTING_WRITE',    'Sửa thông số hệ thống, thông tin cửa hàng', 'setting'),
    ('PRICE_READ',       'Xem bảng giá, lịch sử giá',            'price'),
    ('PRICE_WRITE',      'Đổi giá, giá thỏa thuận',              'price'),
    ('CATALOG_READ',     'Xem thương hiệu, loại hàng, sản phẩm', 'catalog'),
    ('CATALOG_WRITE',    'Sửa thương hiệu, loại hàng, sản phẩm', 'catalog'),
    ('CUSTOMER_READ',    'Xem khách hàng',                       'customer'),
    ('CUSTOMER_WRITE',   'Thêm, sửa khách hàng',                 'customer'),
    ('INVENTORY_READ',   'Xem tồn kho',                          'inventory'),
    ('INVENTORY_WRITE',  'Nhập kho, điều chỉnh kho',             'inventory'),
    ('SHELL_READ',       'Xem vỏ bình đang mượn, cọc vỏ',        'shell'),
    ('SHELL_WRITE',      'Ghi nhận mượn, thu hồi vỏ',            'shell'),
    ('DEPOSIT_REFUND',   'Hoàn cọc vỏ',                          'shell'),
    ('ORDER_READ',       'Xem đơn hàng',                         'order'),
    ('ORDER_WRITE',      'Lập, sửa đơn hàng',                    'order'),
    ('ORDER_CANCEL',     'Hủy đơn hàng',                         'order'),
    ('DELIVERY_ASSIGN',  'Phân công người giao',                 'order'),
    ('MY_DELIVERY_READ', 'Xem đơn đã giao trong ngày của mình',  'order'),
    ('PAYMENT_READ',     'Xem thanh toán, công nợ',              'payment'),
    ('PAYMENT_WRITE',    'Thanh toán, ghi nợ, thu nợ',           'payment'),
    ('INVOICE_READ',     'Xem hóa đơn',                          'invoice'),
    ('INVOICE_PRINT',    'Xuất, in hóa đơn',                     'invoice'),
    ('REPORT_READ',      'Xem báo cáo doanh thu, tồn kho',       'report'),
    ('AUDIT_READ',       'Xem nhật ký thao tác',                 'audit'),
    ('NOTIFICATION_READ','Xem thông báo nhắc nợ, tồn kho',       'notification');

-- ADMIN: toàn bộ quyền
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r CROSS JOIN permissions p WHERE r.code = 'ADMIN';

-- MANAGER
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r JOIN permissions p ON p.code IN (
    'USER_READ','PRICE_READ','CATALOG_READ','CATALOG_WRITE','CUSTOMER_READ','CUSTOMER_WRITE',
    'INVENTORY_READ','INVENTORY_WRITE','SHELL_READ','SHELL_WRITE','DEPOSIT_REFUND',
    'ORDER_READ','ORDER_WRITE','ORDER_CANCEL','DELIVERY_ASSIGN','MY_DELIVERY_READ',
    'PAYMENT_READ','PAYMENT_WRITE','INVOICE_READ','INVOICE_PRINT','REPORT_READ','NOTIFICATION_READ')
WHERE r.code = 'MANAGER';

-- STAFF
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r JOIN permissions p ON p.code IN (
    'PRICE_READ','CATALOG_READ','CUSTOMER_READ','CUSTOMER_WRITE','INVENTORY_READ',
    'SHELL_READ','SHELL_WRITE','ORDER_READ','ORDER_WRITE','DELIVERY_ASSIGN',
    'PAYMENT_READ','PAYMENT_WRITE','INVOICE_READ','INVOICE_PRINT','NOTIFICATION_READ')
WHERE r.code = 'STAFF';

-- SHIPPER (dữ liệu chỉ của mình do tầng service giới hạn)
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r JOIN permissions p ON p.code IN (
    'CUSTOMER_READ','SHELL_READ','SHELL_WRITE','ORDER_READ','MY_DELIVERY_READ',
    'PAYMENT_WRITE','INVOICE_READ')
WHERE r.code = 'SHIPPER';

-- Tài khoản ADMIN mặc định
INSERT INTO users (username, password_hash, full_name, status, employment_status, hired_date, must_change_password)
VALUES ('admin', '$2a$10$jk44wkkL/gub7q3fhbk22.ICqFe801zrPk7lfpLWUu9pI2nWnpPDi', 'Quản trị viên', 'ACTIVE', 'DANG_LAM', CURRENT_DATE, TRUE);

INSERT INTO user_roles (user_id, role_id)
SELECT u.id, r.id FROM users u CROSS JOIN roles r WHERE u.username = 'admin' AND r.code = 'ADMIN';
