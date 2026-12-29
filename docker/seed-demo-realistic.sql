-- =====================================================================
-- docker/seed-demo-realistic.sql
-- Bộ dữ liệu vận hành thực tế cho Đại lý Gas Gia Huy (Nha Trang, Khánh Hòa)
-- Dành cho môi trường Demo Live (PostgreSQL sau khi Flyway đã chạy V1–V4).
-- Chạy an toàn nhiều lần (ON CONFLICT DO NOTHING).
--
-- Cách chạy trên Windows PowerShell (dùng docker cp để giữ nguyên 100% UTF-8 tiếng Việt):
--   docker cp docker\seed-demo-realistic.sql gas-gia-huy-postgres:/tmp/seed-demo-realistic.sql
--   docker exec -e PGCLIENTENCODING=UTF8 gas-gia-huy-postgres psql -v ON_ERROR_STOP=1 -U gas_gia_huy -d gas_gia_huy -f /tmp/seed-demo-realistic.sql
-- =====================================================================

SET client_encoding = 'UTF8';

BEGIN;

-- 1. Mở sẵn tài khoản admin (không ép đổi mật khẩu khi demo) và tạo thêm tài khoản MANAGER mặc định (Admin@123)
UPDATE users SET must_change_password = FALSE WHERE username = 'admin';

INSERT INTO users (username, password_hash, full_name, phone, status, must_change_password)
SELECT 'manager', password_hash, 'Lê Thị C (Quản lý)', '0905 118 229', 'ACTIVE', FALSE
FROM users WHERE username = 'admin'
ON CONFLICT (username) DO NOTHING;

INSERT INTO user_roles (user_id, role_id)
SELECT u.id, r.id FROM users u CROSS JOIN roles r
WHERE u.username = 'manager' AND r.code = 'MANAGER'
ON CONFLICT DO NOTHING;

-- 2. Danh bạ 6 người giao hàng (5 đang làm, 1 đã nghỉ)
INSERT INTO delivery_persons (code, full_name, phone, is_active, note) VALUES
    ('GH-01', 'Phạm Văn Tài',    '0905 312 488', TRUE,  'Tuyến Tây Nha Trang – Cầu Bè'),
    ('GH-02', 'Võ Minh Khoa',    '0934 721 105', TRUE,  'Tuyến 23/10 – Vĩnh Thạnh'),
    ('GH-03', 'Nguyễn Hoàng Nam','0987 440 219', TRUE,  'Tuyến Phước Hải – Lê Hồng Phong'),
    ('GH-04', 'Trần Quốc Bảo',   '0356 812 904', TRUE,  'Tuyến Vĩnh Hải – Phạm Văn Đồng'),
    ('GH-05', 'Lê Thanh Hùng',   '0389 205 631', TRUE,  'Tuyến Vĩnh Ngọc – Diên Phú'),
    ('GH-06', 'Đặng Hữu Lộc',    '0914 662 309', FALSE, 'Đã nghỉ việc')
ON CONFLICT (code) DO NOTHING;

-- 2b. Hồ sơ lương cơ bản cho các nhân viên giao hàng (để mở trang Bảng lương có sẵn số liệu ngay)
INSERT INTO staff_salary_profiles (delivery_person_id, base_salary, standard_work_days, fuel_allowance)
SELECT id, 7800000, 26, 500000 FROM delivery_persons
ON CONFLICT (delivery_person_id) DO NOTHING;

-- 2c. Thiết lập đủ 8 mức giá vỏ 12kg & 45kg (nếu DB mới tạo chưa cấu hình giá vỏ)
WITH default_shells(weight_kg, ptype, amt) AS (
    VALUES
    (12::numeric, 'SELL_TO_CUSTOMER',        250000::bigint),
    (12::numeric, 'BUYBACK_SAME_BRAND_NEW',  200000::bigint),
    (12::numeric, 'BUYBACK_SAME_BRAND_USED', 150000::bigint),
    (12::numeric, 'BUYBACK_OTHER_BRAND',     100000::bigint),
    (45::numeric, 'SELL_TO_CUSTOMER',       1500000::bigint),
    (45::numeric, 'BUYBACK_SAME_BRAND_NEW', 1200000::bigint),
    (45::numeric, 'BUYBACK_SAME_BRAND_USED',1000000::bigint),
    (45::numeric, 'BUYBACK_OTHER_BRAND',     800000::bigint)
)
UPDATE shell_price_settings s
SET amount = d.amt, updated_at = now()
FROM default_shells d
WHERE s.cylinder_weight_kg = d.weight_kg
  AND s.price_type = d.ptype
  AND s.amount IS NULL;

-- 3. 15 Thương hiệu thật (Gas, Gạo, Nước)
INSERT INTO brands (code, name, description, is_active) VALUES
    ('PETROLIMEX',   'Petrolimex Gas',   'Tổng công ty Gas Petrolimex — chi nhánh Khánh Hòa', TRUE),
    ('SAIGON_PETRO', 'Saigon Petro',     'Gas dân dụng và công nghiệp Saigon Petro (SP)', TRUE),
    ('PVGAS',        'PetroVietnam Gas', 'Tổng công ty Khí Việt Nam (PV Gas LPG)', TRUE),
    ('GIADINH_GAS',  'Gia Đình Gas',     'Thương hiệu Gia Đình Gas', TRUE),
    ('TOTALGAS',     'TotalGas',         'Gas dân dụng TotalGas chính hãng', TRUE),
    ('ONG_CUA',      'Gạo Ông Cua',      'Gạo đặc sản ST25 chính hãng Hồ Quang Trí', TRUE),
    ('LOC_TROI',     'Lộc Trời',         'Gạo đóng túi Hạt Ngọc Trời — Tập đoàn Lộc Trời', TRUE),
    ('VUA_GAO',      'Vua Gạo',          'Gạo sạch đóng túi Vua Gạo', TRUE),
    ('NANG_HOA',     'Gạo Nàng Hoa',     'Gạo Nàng Hoa dẻo thơm bao 10kg – 25kg', TRUE),
    ('LAVIE',        'La Vie',           'Nước khoáng thiên nhiên La Vie & La Vie Viva', TRUE),
    ('VINH_HAO',     'Vĩnh Hảo',         'Nước khoáng Vĩnh Hảo và nước tinh khiết Vihawa', TRUE),
    ('ION_LIFE',     'Ion-Life',         'Nước uống ion kiềm cao cấp đóng bình 19L', TRUE),
    ('BIDRICO',      'Bidrico',          'Nước tinh khiết Bidrico bình 19L', TRUE),
    ('AQUAFINA',     'Aquafina',         'Nước tinh khiết đóng chai Aquafina theo thùng', TRUE),
    ('SATORI',       'Satori',           'Nước tinh khiết hoàn lưu khoáng Satori bình 20L', TRUE)
ON CONFLICT (code) DO NOTHING;

-- 4. 24 Sản phẩm thật kèm giá thị trường 2026 & tồn kho thực tế
WITH prod_seed(code, name, cat_code, brand_code, unit, has_shell, weight_kg, price, full_qty, empty_qty, descr) AS (
    VALUES
    ('GAS12-PLX',    'Gas Petrolimex 12kg (van chụp)',         'GAS_NHO', 'PETROLIMEX',   'bình',  TRUE,  12::numeric,  615000::bigint, 28::bigint, 14::bigint, 'Bình gas dân dụng Petrolimex 12kg chính hãng'),
    ('GAS12-SP',     'Gas Saigon Petro 12kg (xám/đỏ)',         'GAS_NHO', 'SAIGON_PETRO', 'bình',  TRUE,  12::numeric,  605000::bigint, 24::bigint, 11::bigint, 'Bình gas Saigon Petro 12kg'),
    ('GAS12-PV',     'Gas PetroVietnam 12kg (PV Gas)',         'GAS_NHO', 'PVGAS',        'bình',  TRUE,  12::numeric,  620000::bigint,  7::bigint,  9::bigint, 'Bình gas PV Gas LPG 12kg'),
    ('GAS12-GD',     'Gas Gia Đình 12kg (xanh/vàng)',          'GAS_NHO', 'GIADINH_GAS',  'bình',  TRUE,  12::numeric,  595000::bigint, 19::bigint,  8::bigint, 'Bình gas Gia Đình 12kg'),
    ('GAS12-TT',     'Gas TotalGas 12kg',                      'GAS_NHO', 'TOTALGAS',     'bình',  TRUE,  12::numeric,  610000::bigint,  6::bigint,  5::bigint, 'Bình gas TotalGas 12kg'),
    ('GAS45-PLX',    'Gas Petrolimex công nghiệp 45kg',        'GAS_LON', 'PETROLIMEX',   'bình',  TRUE,  45::numeric, 2320000::bigint, 14::bigint,  6::bigint, 'Bình gas công nghiệp 45kg cho quán ăn, nhà hàng'),
    ('GAS45-SP',     'Gas Saigon Petro công nghiệp 45kg',      'GAS_LON', 'SAIGON_PETRO', 'bình',  TRUE,  45::numeric, 2280000::bigint, 12::bigint,  5::bigint, 'Bình gas công nghiệp Saigon Petro 45kg'),
    ('GAS45-PV',     'Gas PetroVietnam công nghiệp 45kg',      'GAS_LON', 'PVGAS',        'bình',  TRUE,  45::numeric, 2350000::bigint,  4::bigint,  3::bigint, 'Bình gas công nghiệp PV Gas 45kg'),
    ('GAS45-GD',     'Gas Gia Đình công nghiệp 45kg',          'GAS_LON', 'GIADINH_GAS',  'bình',  TRUE,  45::numeric, 2250000::bigint, 10::bigint,  4::bigint, 'Bình gas công nghiệp Gia Đình 45kg'),
    ('GAO-ST25-OC5', 'Gạo ST25 Ông Cua',                      'GAO',     'ONG_CUA',      'kg',    FALSE, NULL,          43000::bigint, 170::bigint, 0::bigint, 'Gạo đặc sản ST25 chính hãng Hồ Quang Trí (chuẩn bao 25kg, bán lẻ theo kg)'),
    ('GAO-ST25-VG5', 'Gạo Vua Gạo ST25',                      'GAO',     'VUA_GAO',      'kg',    FALSE, NULL,          37000::bigint, 130::bigint, 0::bigint, 'Gạo thơm ST25 Vua Gạo (chuẩn bao 25kg, bán lẻ theo kg)'),
    ('GAO-HNT-TL5',  'Gạo Hạt Ngọc Trời Thiên Long',          'GAO',     'LOC_TROI',     'kg',    FALSE, NULL,          26000::bigint, 210::bigint, 0::bigint, 'Gạo thơm dẻo Lộc Trời chuẩn SRP (chuẩn bao 25kg, bán lẻ theo kg)'),
    ('GAO-HNT-BD5',  'Gạo Hạt Ngọc Trời Bắc Đẩu',             'GAO',     'LOC_TROI',     'kg',    FALSE, NULL,          31000::bigint,  40::bigint, 0::bigint, 'Gạo thơm dẻo Hạt Ngọc Trời Bắc Đẩu (chuẩn bao 25kg, bán lẻ theo kg)'),
    ('GAO-NH-10',    'Gạo Nàng Hoa',                          'GAO',     'NANG_HOA',     'kg',    FALSE, NULL,          22000::bigint, 250::bigint, 0::bigint, 'Gạo Nàng Hoa hạt dài dẻo ngọt (chuẩn bao 25kg, bán lẻ theo kg)'),
    ('GAO-NH-25',    'Gạo Nàng Hoa (cho quán)',               'GAO',     'NANG_HOA',     'kg',    FALSE, NULL,          21200::bigint, 375::bigint, 0::bigint, 'Gạo Nàng Hoa chuẩn bao 25kg cho quán cơm, cho phép sớt lẻ theo kg'),
    ('GAO-TT-10',    'Gạo Thơm Thái hạt dài',                 'GAO',     'VUA_GAO',      'kg',    FALSE, NULL,          20000::bigint, 300::bigint, 0::bigint, 'Gạo Thơm Thái mềm cơm (chuẩn bao 25kg, bán lẻ theo kg)'),
    ('NUOC-LV-19L',  'Nước khoáng La Vie bình 19L',            'NUOC',    'LAVIE',        'bình',  FALSE, NULL,          72000::bigint, 55::bigint,  0::bigint, 'Nước khoáng thiên nhiên La Vie 19L'),
    ('NUOC-LV-VIVA', 'Nước tinh khiết La Vie Viva có vòi 18.5L','NUOC',   'LAVIE',        'bình',  FALSE, NULL,          64000::bigint, 48::bigint,  0::bigint, 'Nước tinh khiết La Vie Viva có vòi'),
    ('NUOC-VH-20L',  'Nước khoáng Vĩnh Hảo bình 20L',          'NUOC',    'VINH_HAO',     'bình',  FALSE, NULL,          75000::bigint, 40::bigint,  0::bigint, 'Nước khoáng thiên nhiên Vĩnh Hảo 20L'),
    ('NUOC-VHW-20L', 'Nước tinh khiết Vihawa bình 20L',        'NUOC',    'VINH_HAO',     'bình',  FALSE, NULL,          62000::bigint, 65::bigint,  0::bigint, 'Nước tinh khiết Vihawa 20L'),
    ('NUOC-IL-19L',  'Nước ion kiềm Ion-Life bình 19L',        'NUOC',    'ION_LIFE',     'bình',  FALSE, NULL,          76000::bigint,  9::bigint,  0::bigint, 'Nước uống ion kiềm Ion-Life 19L'),
    ('NUOC-BD-19L',  'Nước tinh khiết Bidrico bình 19L',       'NUOC',    'BIDRICO',      'bình',  FALSE, NULL,          42000::bigint, 72::bigint,  0::bigint, 'Nước tinh khiết Bidrico 19L'),
    ('NUOC-AQF-500', 'Nước Aquafina thùng 24 chai 500ml',      'NUOC',    'AQUAFINA',     'thùng', FALSE, NULL,         102000::bigint, 38::bigint,  0::bigint, 'Thùng 24 chai Aquafina 500ml'),
    ('NUOC-STR-20L', 'Nước khoáng Satori bình 20L',            'NUOC',    'SATORI',       'bình',  FALSE, NULL,          60000::bigint, 32::bigint,  0::bigint, 'Nước hoàn lưu khoáng Satori 20L')
)
INSERT INTO products (code, name, category_id, brand_id, unit, has_shell, cylinder_weight_kg, description, is_active)
SELECT ps.code, ps.name, c.id, b.id, ps.unit, ps.has_shell, ps.weight_kg, ps.descr, TRUE
FROM prod_seed ps
JOIN product_categories c ON c.code = ps.cat_code
JOIN brands b ON b.code = ps.brand_code
ON CONFLICT (code) DO NOTHING;

-- 4b. Giá bán mặc định (chỉ thêm nếu sản phẩm chưa có giá)
WITH price_seed(code, unit_price) AS (
    VALUES
    ('GAS12-PLX', 615000), ('GAS12-SP', 605000), ('GAS12-PV', 620000), ('GAS12-GD', 595000), ('GAS12-TT', 610000),
    ('GAS45-PLX', 2320000), ('GAS45-SP', 2280000), ('GAS45-PV', 2350000), ('GAS45-GD', 2250000),
    ('GAO-ST25-OC5', 43000), ('GAO-ST25-VG5', 37000), ('GAO-HNT-TL5', 26000), ('GAO-HNT-BD5', 31000),
    ('GAO-NH-10', 22000), ('GAO-NH-25', 21200), ('GAO-TT-10', 20000),
    ('NUOC-LV-19L', 72000), ('NUOC-LV-VIVA', 64000), ('NUOC-VH-20L', 75000), ('NUOC-VHW-20L', 62000),
    ('NUOC-IL-19L', 76000), ('NUOC-BD-19L', 42000), ('NUOC-AQF-500', 102000), ('NUOC-STR-20L', 60000)
)
INSERT INTO product_prices (product_id, unit_price, effective_from, effective_to, created_by, note)
SELECT p.id, ps.unit_price, CURRENT_DATE - INTERVAL '30 days', NULL, u.id, 'Giá bán lẻ thị trường 2026'
FROM price_seed ps
JOIN products p ON p.code = ps.code
CROSS JOIN (SELECT id FROM users WHERE username = 'admin' LIMIT 1) u
WHERE NOT EXISTS (SELECT 1 FROM product_prices pp WHERE pp.product_id = p.id);

-- 4c. Tồn kho bình đầy / hàng hóa đầu kỳ
WITH stock_seed(code, full_qty) AS (
    VALUES
    ('GAS12-PLX', 28), ('GAS12-SP', 24), ('GAS12-PV', 7), ('GAS12-GD', 19), ('GAS12-TT', 6),
    ('GAS45-PLX', 14), ('GAS45-SP', 12), ('GAS45-PV', 4), ('GAS45-GD', 10),
    ('GAO-ST25-OC5', 170), ('GAO-ST25-VG5', 130), ('GAO-HNT-TL5', 210), ('GAO-HNT-BD5', 40),
    ('GAO-NH-10', 250), ('GAO-NH-25', 375), ('GAO-TT-10', 300),
    ('NUOC-LV-19L', 55), ('NUOC-LV-VIVA', 48), ('NUOC-VH-20L', 40), ('NUOC-VHW-20L', 65),
    ('NUOC-IL-19L', 9), ('NUOC-BD-19L', 72), ('NUOC-AQF-500', 38), ('NUOC-STR-20L', 32)
)
INSERT INTO inventory_balances (warehouse_id, product_id, full_quantity)
SELECT c.warehouse_id, p.id, ss.full_qty
FROM stock_seed ss
JOIN products p ON p.code = ss.code
JOIN product_categories c ON c.id = p.category_id
ON CONFLICT (warehouse_id, product_id) DO NOTHING;

-- 4d. Tồn vỏ rỗng đầu kỳ tại Kho Gas
WITH empty_seed(brand_code, weight_kg, qty) AS (
    VALUES
    ('PETROLIMEX', 12::numeric, 14), ('PETROLIMEX', 45::numeric, 6),
    ('SAIGON_PETRO', 12::numeric, 11), ('SAIGON_PETRO', 45::numeric, 5),
    ('PVGAS', 12::numeric, 9), ('PVGAS', 45::numeric, 3),
    ('GIADINH_GAS', 12::numeric, 8), ('GIADINH_GAS', 45::numeric, 4),
    ('TOTALGAS', 12::numeric, 5)
)
INSERT INTO empty_shell_balances (warehouse_id, brand_id, cylinder_weight_kg, quantity_on_hand)
SELECT w.id, b.id, es.weight_kg, es.qty
FROM empty_seed es
JOIN brands b ON b.code = es.brand_code
CROSS JOIN (SELECT id FROM warehouses WHERE code = 'WH-GAS' LIMIT 1) w
ON CONFLICT (warehouse_id, brand_id, cylinder_weight_kg) DO NOTHING;

-- 4e. Thương hiệu, 22 mẫu Bếp & 18 Linh kiện bếp thực tế (riêng theo bếp + dùng chung bán lẻ)
INSERT INTO brands (code, name, description, is_active) VALUES
    ('RINNAI',    'Rinnai',    'Bếp dương, bếp âm và linh kiện công nghệ Nhật Bản Rinnai', TRUE),
    ('NAMILUX',   'Namilux',   'Bếp đôi, bếp mini và van điều áp tự ngắt an toàn Namilux', TRUE),
    ('SUNHOUSE',  'Sunhouse',  'Bếp đôi mặt kính cường lực và phụ kiện Sunhouse', TRUE),
    ('PALOMA',    'Paloma',    'Bếp Nhật Bản Paloma bền bỉ, đầu đốt tiết kiệm gas', TRUE),
    ('SAKURA',    'Sakura',    'Bếp mặt kính và inox công nghệ Đài Loan Sakura bền đẹp', TRUE),
    ('BLUESTAR',  'Bluestar',  'Bếp đôi mặt kính phổ thông Bluestar tiết kiệm gas', TRUE),
    ('WONDERFUL', 'Wonderful', 'Bếp công nghiệp khò và linh kiện bếp phổ thông', TRUE)
ON CONFLICT (code) DO NOTHING;

WITH stove_seed(code, name, cat_code, brand_code, unit, price, full_qty, descr) AS (
    VALUES
    -- 22 mẫu Bếp phổ biến tại Việt Nam (Namilux, Rinnai, Sunhouse, Paloma, Sakura, Bluestar, công nghiệp)
    ('BEP-RN-360',    'Bếp đôi Rinnai RV-360(G)N mặt men',             'BEP_GAS',       'RINNAI',    'cái', 1150000::bigint,  6::bigint, 'Bếp đôi dương mặt phủ men chống dính, đánh lửa Magneto, đầu đốt gang bền bỉ'),
    ('BEP-RN-260',    'Bếp đôi Rinnai RV-260(G)N đầu đốt đồng',        'BEP_GAS',       'RINNAI',    'cái',  980000::bigint,  5::bigint, 'Bếp đôi Rinnai phổ thông, đầu đốt đồng thau ngọn lửa xanh'),
    ('BEP-RN-375',    'Bếp đôi Rinnai RV-375(G)N mặt men có đầu hâm',  'BEP_GAS',       'RINNAI',    'cái', 1350000::bigint,  5::bigint, 'Bếp đôi Rinnai có đầu hâm tiện lợi, đánh lửa Magneto siêu nhạy'),
    ('BEP-RN-4680',   'Bếp đôi mặt kính Rinnai RV-4680(G) nguyên khối','BEP_GAS',       'RINNAI',    'cái', 2150000::bigint,  4::bigint, 'Bếp đôi mặt kính cường lực nguyên khối Rinnai, đầu đốt đồng tiết kiệm gas'),
    ('BEP-RN-715GL',  'Bếp đôi mặt kính Rinnai RV-715Slim(GL-D)',      'BEP_GAS',       'RINNAI',    'cái', 2650000::bigint,  4::bigint, 'Bếp đôi dương mặt kính cường lực thiết kế Slim mỏng gọn, đầu đốt đồng thau siêu bền'),
    ('BEP-RN-AM2G',   'Bếp âm Rinnai RVB-2Gi(B) mặt kính cường lực',   'BEP_GAS',       'RINNAI',    'cái', 3450000::bigint,  3::bigint, 'Bếp âm 2 lò mặt kính Schott chịu nhiệt, đánh lửa IC, cảm biến ngắt gas tự động'),
    ('BEP-NM-601',    'Bếp đôi Namilux NA-601ASM mặt inox',            'BEP_GAS',       'NAMILUX',   'cái',  690000::bigint,  8::bigint, 'Bếp đôi dương mặt inox chống gỉ, công nghệ Nhật Bản, tiết kiệm gas'),
    ('BEP-NM-682',    'Bếp đôi Namilux NA-682AFM mặt men chống dính',  'BEP_GAS',       'NAMILUX',   'cái',  760000::bigint,  7::bigint, 'Bếp đôi dương Namilux mặt men dễ lau chùi, kiềng 5 chân chắc chắn'),
    ('BEP-NM-705',    'Bếp đôi Namilux NA-705AXM mặt inox dày',        'BEP_GAS',       'NAMILUX',   'cái',  820000::bigint,  7::bigint, 'Bếp đôi dương Namilux khung inox dày chắc chắn, đầu đốt hợp kim bền bỉ'),
    ('BEP-NM-DL2163', 'Bếp đôi mặt kính Namilux DL2163PG',             'BEP_GAS',       'NAMILUX',   'cái', 1050000::bigint,  5::bigint, 'Bếp đôi dương mặt kính cường lực chịu lực chịu nhiệt Namilux, dễ vệ sinh'),
    ('BEP-NM-DL2463', 'Bếp đôi mặt kính Namilux DL2463PG đầu đốt đồng','BEP_GAS',       'NAMILUX',   'cái', 1180000::bigint,  5::bigint, 'Bếp đôi mặt kính Namilux cao cấp, đầu đốt đồng thau chống ăn mòn'),
    ('BEP-NM-MINI',   'Bếp mini du lịch Namilux NA-192PF',             'BEP_GAS',       'NAMILUX',   'cái',  320000::bigint, 12::bigint, 'Bếp mini van ngắt an toàn Inline-Cut dùng bình gas lon'),
    ('BEP-NM-MINI2',  'Bếp mini chống gió Namilux Mother NA-242PF',    'BEP_GAS',       'NAMILUX',   'cái',  390000::bigint, 10::bigint, 'Bếp mini cao cấp Namilux Mother công suất mạnh, vòng chắn gió tốt'),
    ('BEP-SH-3105',   'Bếp đôi mặt kính Sunhouse SHB3105MD',           'BEP_GAS',       'SUNHOUSE',  'cái',  920000::bigint,  7::bigint, 'Bếp đôi mặt kính cường lực phổ thông Sunhouse, họng inox chịu nhiệt'),
    ('BEP-SH-3223',   'Bếp đôi mặt kính Sunhouse SHB3223MT',           'BEP_GAS',       'SUNHOUSE',  'cái', 1090000::bigint,  6::bigint, 'Bếp đôi mặt kính cường lực họa tiết sang trọng, họng thép không gỉ'),
    ('BEP-SH-3365',   'Bếp đôi mặt kính Sunhouse SHB3365 đầu đốt đồng','BEP_GAS',       'SUNHOUSE',  'cái', 1290000::bigint,  6::bigint, 'Bếp đôi mặt kính cường lực toàn phần Sunhouse, đầu đốt đồng thau ngọn lửa xanh'),
    ('BEP-SH-AM88',   'Bếp âm mặt kính Sunhouse Mama MMB0782L',        'BEP_GAS',       'SUNHOUSE',  'cái', 2890000::bigint,  3::bigint, 'Bếp âm 2 lò mặt kính cường lực Sunhouse Mama, đánh lửa IC, kiềng gang dày'),
    ('BEP-PL-V71',    'Bếp đôi Paloma PA-V71ER mặt men Nhật',          'BEP_GAS',       'PALOMA',    'cái', 2250000::bigint,  4::bigint, 'Bếp đôi Nhật Bản siêu bền, đầu đốt Eco siêu tiết kiệm gas'),
    ('BEP-PL-7PSJ',   'Bếp đôi Paloma PA-7PSJ mặt men cao cấp Nhật',   'BEP_GAS',       'PALOMA',    'cái', 2950000::bigint,  3::bigint, 'Bếp đôi nhập khẩu nguyên chiếc Nhật Bản, cảm biến ngắt gas an toàn'),
    ('BEP-SK-690G',   'Bếp đôi mặt kính Sakura SG-690G đầu đốt đồng',  'BEP_GAS',       'SAKURA',    'cái', 1590000::bigint,  5::bigint, 'Bếp đôi mặt kính cường lực Sakura Đài Loan, đầu đốt đồng 2 vòng lửa'),
    ('BEP-BS-290',    'Bếp đôi mặt kính Bluestar NG-5780C tiết kiệm',  'BEP_GAS',       'BLUESTAR',  'cái',  850000::bigint,  8::bigint, 'Bếp đôi mặt kính cường lực Bluestar giá tốt, điếu inox bền bỉ'),
    ('BEP-CN-5A1',    'Bếp công nghiệp khò Wonderful 5A1',             'BEP_GAS',       'WONDERFUL', 'cái',  750000::bigint,  7::bigint, 'Bếp khò cao áp gang đúc chuyên dụng cho quán ăn, nhà hàng, nấu tiệc'),
    -- 10 Linh kiện riêng theo từng dòng bếp (vẫn bán lẻ từng món cho khách)
    ('LK-MD-RN360',   'Miếng đồng (mâm chia lửa) Rinnai RV-360 / RV-260',  'LINH_KIEN_BEP', 'RINNAI',    'cái',   95000::bigint, 22::bigint, 'Mâm chia lửa đồng thau nguyên khối lắp vừa bếp Rinnai RV-360, RV-260'),
    ('LK-MD-RN715',   'Mâm chia lửa đồng thau Rinnai RV-715Slim (lớn)',    'LINH_KIEN_BEP', 'RINNAI',    'cái',  145000::bigint, 12::bigint, 'Mâm chia lửa đồng thau chính hãng cho dòng bếp mặt kính Rinnai RV-715Slim'),
    ('LK-DIEU-RN',    'Điếu inox bếp dương Rinnai (trái / phải)',          'LINH_KIEN_BEP', 'RINNAI',    'cái',   65000::bigint, 18::bigint, 'Ống điếu inox không gỉ chịu nhiệt cao dành cho bếp dương Rinnai'),
    ('LK-MD-RNAM',    'Mâm chia lửa đồng thau bếp âm Rinnai RVB-2Gi',      'LINH_KIEN_BEP', 'RINNAI',    'cái',  220000::bigint,  8::bigint, 'Mâm chia lửa đồng thau 2 vòng lửa có đầu hâm cho bếp âm Rinnai'),
    ('LK-KIENG-RNAM', 'Kiềng gang đúc vuông bếp âm Rinnai RVB-2Gi',        'LINH_KIEN_BEP', 'RINNAI',    'cái',  115000::bigint, 10::bigint, 'Kiềng gang đúc nặng chống trượt nồi chuyên cho bếp âm Rinnai'),
    ('LK-NUT-KIM',    'Nút vặn hợp kim nhôm sang trọng cho bếp âm',    'LINH_KIEN_BEP', 'RINNAI',    'cái',   48000::bigint, 16::bigint, 'Núm xoay kim loại chịu nhiệt cao cấp dùng thay thế cho bếp âm mặt kính'),
    ('LK-MD-NM601',   'Mâm chia lửa hợp kim Namilux NA-601 / 705 / Kính',  'LINH_KIEN_BEP', 'NAMILUX',   'cái',   55000::bigint, 24::bigint, 'Đầu đốt hợp kim chịu nhiệt lắp vừa bếp đôi Namilux NA-601, NA-705, DL2163 & Sunhouse'),
    ('LK-MD-PLV71',   'Đầu đốt đồng thau chính hãng Paloma PA-V71',        'LINH_KIEN_BEP', 'PALOMA',    'cái',  165000::bigint,  9::bigint, 'Đầu đốt Eco đồng thau chính hãng Paloma Nhật Bản'),
    ('LK-DIEU-CN5A1', 'Điếu gang đúc + hoa sen bếp khò công nghiệp 5A1',   'LINH_KIEN_BEP', 'WONDERFUL', 'bộ',   120000::bigint, 14::bigint, 'Cụm điếu gang và bát chia lửa bếp khò cao áp 5A1 cho quán ăn'),
    ('LK-IC-BEPAM',   'Bộ đánh lửa IC dùng pin bếp âm (2 đầu)',        'LINH_KIEN_BEP', 'RINNAI',    'bộ',   145000::bigint,  7::bigint, 'Hộp đánh lửa IC 1.5V kèm dây cao áp dùng thay thế cho bếp âm'),
    -- 8 Linh kiện dùng chung (phù hợp đa số bếp dương & bán lẻ phổ biến)
    ('LK-KIENG-5C',   'Kiềng bếp dương 5 chân tráng men (dùng chung)', 'LINH_KIEN_BEP', 'WONDERFUL', 'cái',   35000::bigint, 35::bigint, 'Kiềng thép tráng men 5 chân tiêu chuẩn lắp vừa hầu hết bếp dương'),
    ('LK-KIENG-CG',   'Kiềng chắn gió tiết kiệm gas 5 chân',               'LINH_KIEN_BEP', 'WONDERFUL', 'cái',   55000::bigint, 20::bigint, 'Kiềng chắn gió tập trung nhiệt giúp giảm hao gas khi nấu'),
    ('LK-KHAY-INOX',  'Khay hứng mỡ inox tròn bếp dương (dùng chung)', 'LINH_KIEN_BEP', 'WONDERFUL', 'cái',   25000::bigint, 30::bigint, 'Khay hứng dầu mỡ inox 304 dễ tháo rửa, lắp vừa đa số bếp dương 2 lò'),
    ('LK-NUT-8MM',    'Nút vặn bếp nhựa chịu nhiệt trục 8mm',          'LINH_KIEN_BEP', 'WONDERFUL', 'cái',   18000::bigint, 45::bigint, 'Núm vặn bật bếp lỗ trục bán nguyệt 8mm dùng chung nhiều dòng bếp'),
    ('LK-VAN-NM',     'Van điều áp tự ngắt an toàn Namilux NA-336S',       'LINH_KIEN_BEP', 'NAMILUX',   'cái',  240000::bigint, 18::bigint, 'Van giảm áp có cầu chì tự ngắt gas khi tuột/đứt dây, an toàn tuyệt đối'),
    ('LK-VAN-CHUP',   'Van chụp an toàn Petrolimex chính hãng',            'LINH_KIEN_BEP', 'PETROLIMEX','cái',  295000::bigint, 14::bigint, 'Van chụp cao cấp chuyên dụng cho bình gas Petrolimex 12kg van chụp'),
    ('LK-DAY-THEP',   'Dây dẫn gas lõi thép chống chuột 1.5m + cổ dê',     'LINH_KIEN_BEP', 'NAMILUX',   'bộ',    85000::bigint, 30::bigint, 'Dây dẫn gas cao su 3 lớp lõi thép chống chuột cắn kèm 2 cổ dê inox'),
    ('LK-SU-DL',      'Sứ đánh lửa + dây cao áp Magneto phổ thông',        'LINH_KIEN_BEP', 'WONDERFUL', 'cái',   28000::bigint, 26::bigint, 'Đầu sứ đánh lửa cơ Magneto thay thế khi bếp đánh lửa yếu hoặc không lên tia')
)
INSERT INTO products (code, name, category_id, brand_id, unit, has_shell, cylinder_weight_kg, description, is_active)
SELECT ss.code, ss.name, c.id, b.id, ss.unit, FALSE, NULL, ss.descr, TRUE
FROM stove_seed ss
JOIN product_categories c ON c.code = ss.cat_code
JOIN brands b ON b.code = ss.brand_code
ON CONFLICT (code) DO NOTHING;

WITH stove_prices(code, unit_price) AS (
    VALUES
    ('BEP-RN-360', 1150000), ('BEP-RN-260', 980000), ('BEP-RN-375', 1350000), ('BEP-RN-4680', 2150000),
    ('BEP-RN-715GL', 2650000), ('BEP-RN-AM2G', 3450000), ('BEP-NM-601', 690000), ('BEP-NM-682', 760000),
    ('BEP-NM-705', 820000), ('BEP-NM-DL2163', 1050000), ('BEP-NM-DL2463', 1180000), ('BEP-NM-MINI', 320000),
    ('BEP-NM-MINI2', 390000), ('BEP-SH-3105', 920000), ('BEP-SH-3223', 1090000), ('BEP-SH-3365', 1290000),
    ('BEP-SH-AM88', 2890000), ('BEP-PL-V71', 2250000), ('BEP-PL-7PSJ', 2950000), ('BEP-SK-690G', 1590000),
    ('BEP-BS-290', 850000), ('BEP-CN-5A1', 750000),
    ('LK-MD-RN360', 95000), ('LK-MD-RN715', 145000), ('LK-DIEU-RN', 65000), ('LK-MD-RNAM', 220000),
    ('LK-KIENG-RNAM', 115000), ('LK-NUT-KIM', 48000), ('LK-MD-NM601', 55000), ('LK-MD-PLV71', 165000),
    ('LK-DIEU-CN5A1', 120000), ('LK-IC-BEPAM', 145000), ('LK-KIENG-5C', 35000), ('LK-KIENG-CG', 55000),
    ('LK-KHAY-INOX', 25000), ('LK-NUT-8MM', 18000), ('LK-VAN-NM', 240000), ('LK-VAN-CHUP', 295000),
    ('LK-DAY-THEP', 85000), ('LK-SU-DL', 28000)
)
INSERT INTO product_prices (product_id, unit_price, effective_from, effective_to, created_by, note)
SELECT p.id, sp.unit_price, CURRENT_DATE - INTERVAL '30 days', NULL, u.id, 'Giá bán lẻ thị trường 2026'
FROM stove_prices sp
JOIN products p ON p.code = sp.code
CROSS JOIN (SELECT id FROM users WHERE username = 'admin' LIMIT 1) u
WHERE NOT EXISTS (SELECT 1 FROM product_prices pp WHERE pp.product_id = p.id);

WITH stove_stock(code, full_qty) AS (
    VALUES
    ('BEP-RN-360', 6), ('BEP-RN-260', 5), ('BEP-RN-375', 5), ('BEP-RN-4680', 4),
    ('BEP-RN-715GL', 4), ('BEP-RN-AM2G', 3), ('BEP-NM-601', 8), ('BEP-NM-682', 7),
    ('BEP-NM-705', 7), ('BEP-NM-DL2163', 5), ('BEP-NM-DL2463', 5), ('BEP-NM-MINI', 12),
    ('BEP-NM-MINI2', 10), ('BEP-SH-3105', 7), ('BEP-SH-3223', 6), ('BEP-SH-3365', 6),
    ('BEP-SH-AM88', 3), ('BEP-PL-V71', 4), ('BEP-PL-7PSJ', 3), ('BEP-SK-690G', 5),
    ('BEP-BS-290', 8), ('BEP-CN-5A1', 7),
    ('LK-MD-RN360', 22), ('LK-MD-RN715', 12), ('LK-DIEU-RN', 18), ('LK-MD-RNAM', 8),
    ('LK-KIENG-RNAM', 10), ('LK-NUT-KIM', 16), ('LK-MD-NM601', 24), ('LK-MD-PLV71', 9),
    ('LK-DIEU-CN5A1', 14), ('LK-IC-BEPAM', 7), ('LK-KIENG-5C', 35), ('LK-KIENG-CG', 20),
    ('LK-KHAY-INOX', 30), ('LK-NUT-8MM', 45), ('LK-VAN-NM', 18), ('LK-VAN-CHUP', 14),
    ('LK-DAY-THEP', 30), ('LK-SU-DL', 26)
)
INSERT INTO inventory_balances (warehouse_id, product_id, full_quantity)
SELECT c.warehouse_id, p.id, ss.full_qty
FROM stove_stock ss
JOIN products p ON p.code = ss.code
JOIN product_categories c ON c.id = p.category_id
ON CONFLICT (warehouse_id, product_id) DO NOTHING;

-- Ánh xạ linh kiện riêng theo từng mẫu bếp
WITH dedicated_links(stove_code, part_code, part_role, note) AS (
    VALUES
    ('BEP-RN-360',    'LK-MD-RN360',   'MAM_CHIA_LUA', 'Lắp chuẩn họng đốt Rinnai RV-360'),
    ('BEP-RN-260',    'LK-MD-RN360',   'MAM_CHIA_LUA', 'Lắp chuẩn họng đốt Rinnai RV-260'),
    ('BEP-RN-375',    'LK-MD-RN360',   'MAM_CHIA_LUA', 'Lắp chuẩn họng đốt Rinnai RV-375'),
    ('BEP-RN-4680',   'LK-MD-RN715',   'MAM_CHIA_LUA', 'Mâm đồng thau cỡ lớn cho bếp kính Rinnai'),
    ('BEP-RN-715GL',  'LK-MD-RN715',   'MAM_CHIA_LUA', 'Mâm đồng thau cỡ lớn cho bếp kính Slim'),
    ('BEP-RN-360',    'LK-DIEU-RN',    'DIEU_BEP',     'Điếu inox dài/ngắn đúng kích thước RV-360'),
    ('BEP-RN-260',    'LK-DIEU-RN',    'DIEU_BEP',     'Điếu inox đúng kích thước RV-260'),
    ('BEP-RN-375',    'LK-DIEU-RN',    'DIEU_BEP',     'Điếu inox bếp dương Rinnai RV-375'),
    ('BEP-RN-4680',   'LK-DIEU-RN',    'DIEU_BEP',     'Điếu inox bếp mặt kính Rinnai'),
    ('BEP-RN-715GL',  'LK-DIEU-RN',    'DIEU_BEP',     'Điếu inox bếp dương Rinnai'),
    ('BEP-RN-AM2G',   'LK-MD-RNAM',    'MAM_CHIA_LUA', 'Mâm đồng thau 2 vòng lửa bếp âm'),
    ('BEP-RN-AM2G',   'LK-KIENG-RNAM', 'KIENG_BEP',    'Kiềng gang vuông vừa khít mặt kính RVB-2Gi'),
    ('BEP-RN-AM2G',   'LK-IC-BEPAM',   'DANH_LUA',     'Hộp đánh lửa IC dùng pin cho bếp âm'),
    ('BEP-RN-AM2G',   'LK-NUT-KIM',    'NUT_VAN',      'Nút xoay kim loại đồng bộ bếp âm Rinnai'),
    ('BEP-SH-AM88',   'LK-MD-RNAM',    'MAM_CHIA_LUA', 'Mâm đồng thau 2 vòng lửa bếp âm kính'),
    ('BEP-SH-AM88',   'LK-KIENG-RNAM', 'KIENG_BEP',    'Kiềng gang vuông chịu lực bếp âm'),
    ('BEP-SH-AM88',   'LK-IC-BEPAM',   'DANH_LUA',     'Bộ đánh lửa IC dùng pin bếp âm'),
    ('BEP-SH-AM88',   'LK-NUT-KIM',    'NUT_VAN',      'Nút xoay kim loại chịu nhiệt bếp âm'),
    ('BEP-NM-601',    'LK-MD-NM601',   'MAM_CHIA_LUA', 'Mâm chia lửa hợp kim chuẩn NA-601'),
    ('BEP-NM-682',    'LK-MD-NM601',   'MAM_CHIA_LUA', 'Mâm chia lửa hợp kim chuẩn NA-682'),
    ('BEP-NM-705',    'LK-MD-NM601',   'MAM_CHIA_LUA', 'Mâm chia lửa hợp kim chuẩn NA-705'),
    ('BEP-NM-DL2163', 'LK-MD-NM601',   'MAM_CHIA_LUA', 'Đầu đốt bếp kính đôi Namilux DL2163'),
    ('BEP-NM-DL2463', 'LK-MD-RN360',   'MAM_CHIA_LUA', 'Đầu đốt đồng thau bếp kính Namilux DL2463'),
    ('BEP-SH-3105',   'LK-MD-NM601',   'MAM_CHIA_LUA', 'Đầu đốt bếp kính phổ thông Sunhouse'),
    ('BEP-SH-3223',   'LK-MD-NM601',   'MAM_CHIA_LUA', 'Tương thích đầu đốt bếp kính Sunhouse'),
    ('BEP-SH-3365',   'LK-MD-RN360',   'MAM_CHIA_LUA', 'Đầu đốt đồng thau bếp kính Sunhouse SHB3365'),
    ('BEP-SK-690G',   'LK-MD-RN715',   'MAM_CHIA_LUA', 'Đầu đốt đồng 2 vòng lửa bếp kính Sakura'),
    ('BEP-BS-290',    'LK-MD-NM601',   'MAM_CHIA_LUA', 'Đầu đốt hợp kim bếp kính Bluestar'),
    ('BEP-PL-V71',    'LK-MD-PLV71',   'MAM_CHIA_LUA', 'Đầu đốt Eco chính hãng Paloma'),
    ('BEP-PL-7PSJ',   'LK-MD-PLV71',   'MAM_CHIA_LUA', 'Đầu đốt Eco chính hãng Paloma PA-7PSJ'),
    ('BEP-CN-5A1',    'LK-DIEU-CN5A1', 'DIEU_BEP',     'Cụm điếu gang + bát sen bếp khò 5A1')
)
INSERT INTO stove_part_compatibilities (stove_product_id, part_product_id, is_universal, part_role, note)
SELECT s.id, p.id, FALSE, dl.part_role, dl.note
FROM dedicated_links dl
JOIN products s ON s.code = dl.stove_code
JOIN products p ON p.code = dl.part_code
ON CONFLICT DO NOTHING;

-- Ánh xạ linh kiện dùng chung (bán lẻ cho đa số các dòng bếp)
WITH universal_links(part_code, part_role, note) AS (
    VALUES
    ('LK-KIENG-5C',  'KIENG_BEP',   'Lắp vừa hầu hết bếp dương 5 chân phổ thông'),
    ('LK-KIENG-CG',  'KIENG_BEP',   'Đặt trực tiếp lên kiềng bếp dương để chắn gió'),
    ('LK-KHAY-INOX', 'KIENG_BEP',   'Khay hứng dầu mỡ inox lắp vừa đa số bếp dương'),
    ('LK-NUT-8MM',   'NUT_VAN',     'Trục bán nguyệt 8mm phổ thông'),
    ('LK-VAN-NM',    'VAN_DAY_GAS', 'Dùng cho mọi bình gas 12kg dân dụng & bếp đôi'),
    ('LK-VAN-CHUP',  'VAN_DAY_GAS', 'Dùng cho bình gas van chụp Petrolimex & bếp gia đình'),
    ('LK-DAY-THEP',  'VAN_DAY_GAS', 'Dây nối chuẩn phi 9mm cho mọi bếp'),
    ('LK-SU-DL',     'DANH_LUA',    'Sứ đánh lửa Magneto dùng chung cho bếp dương')
)
INSERT INTO stove_part_compatibilities (stove_product_id, part_product_id, is_universal, part_role, note)
SELECT NULL, p.id, TRUE, ul.part_role, ul.note
FROM universal_links ul
JOIN products p ON p.code = ul.part_code
ON CONFLICT DO NOTHING;

-- 4f. Gán hình ảnh sản phẩm chuẩn studio cho toàn bộ sản phẩm chưa có ảnh (Gas, Gạo, Nước, Bếp, Linh kiện)
UPDATE products p
SET image_url = CASE
    WHEN p.code IN ('BEP-RN-4680', 'BEP-RN-715GL', 'BEP-NM-DL2163', 'BEP-NM-DL2463', 'BEP-SH-3105', 'BEP-SH-3223', 'BEP-SH-3365', 'BEP-SK-690G', 'BEP-BS-290') THEN '/images/products/stove-glass.jpg'
    WHEN p.code IN ('BEP-RN-AM2G', 'BEP-SH-AM88') THEN '/images/products/stove-builtin.jpg'
    WHEN p.code IN ('BEP-NM-MINI', 'BEP-NM-MINI2') THEN '/images/products/stove-mini.jpg'
    WHEN p.code = 'BEP-CN-5A1' THEN '/images/products/stove-industrial.jpg'
    WHEN p.code LIKE 'BEP-%' THEN '/images/products/stove-classic.jpg'
    WHEN p.code LIKE 'LK-MD-%' OR p.code LIKE 'LK-DIEU-%' THEN '/images/products/part-burner.jpg'
    WHEN p.code LIKE 'LK-VAN-%' OR p.code LIKE 'LK-DAY-%' THEN '/images/products/part-valve-hose.jpg'
    WHEN p.code LIKE 'LK-%' THEN '/images/products/part-kit.jpg'
    WHEN p.code LIKE 'GAS12-%' THEN '/images/products/gas-12kg.jpg'
    WHEN p.code LIKE 'GAS45-%' THEN '/images/products/gas-45kg.jpg'
    WHEN p.code LIKE 'GAO-%' THEN '/images/products/rice-bag.jpg'
    WHEN p.code LIKE 'NUOC-%' THEN '/images/products/water-bottle.jpg'
    ELSE p.image_url
END
WHERE p.image_url IS NULL;

-- 5. Sinh đủ 100 Khách hàng thực tế tại Nha Trang – Khánh Hòa (60 LE, 30 QUAN, 10 VANG_LAI)
DO $$
DECLARE
    le_names TEXT[] := ARRAY[
        'Nguyễn Thị Hoa','Trần Văn Minh','Lê Thị Mai','Phạm Quang Hải','Huỳnh Thị Lan',
        'Võ Thanh Tùng','Đặng Thị Thu Thảo','Bùi Văn Dũng','Đỗ Thị Ngọc Ánh','Ngô Minh Tuấn',
        'Dương Thị Kim Oanh','Lý Hoàng Phúc','Phan Thị Tuyết Nhung','Trịnh Văn Kiên','Mai Thị Thanh Hằng',
        'Nguyễn Văn Toàn','Trần Thị Mỹ Duyên','Lê Quang Vinh','Phạm Thị Hồng Nhung','Vũ Đức Anh',
        'Hoàng Thị Bích Ngọc','Tạ Văn Sơn','Châu Thị Cẩm Tú','Đoàn Minh Nhật','Tống Thị Kim Loan',
        'Nguyễn Hữu Phước','Trần Ngọc Trâm','Lê Văn Thành','Phạm Thị Yến Nhi','Hồ Quốc Khánh',
        'Đinh Thị Mỹ Linh','Cao Văn Hậu','Lương Thị Thu Hiền','Trương Minh Quân','Nguyễn Thị Thanh Tâm',
        'Võ Thị Phương Thảo','Bùi Đức Thắng','Đặng Văn Cường','Phùng Thị Minh Châu','Lâm Hoàng Long',
        'Nguyễn Thị Thu Hà','Trần Quốc Huy','Lê Thị Kiều Diễm','Phạm Văn Lợi','Huỳnh Minh Trí',
        'Ngô Thị Thanh Vân','Đỗ Văn Nghĩa','Phan Quốc Đạt','Trịnh Thị Hồng Hạnh','Mai Văn Trung',
        'Nguyễn Ngọc Bảo Trân','Trần Công Danh','Lê Thị Xuân Hương','Phạm Minh Hiếu','Võ Thị Mỹ Hạnh',
        'Hoàng Văn Lâm','Đoàn Thị Như Ý','Tô Văn Bình','Nguyễn Thị Diễm My','Lý Văn Khải'
    ];
    quan_names TEXT[] := ARRAY[
        'Quán Cơm Tấm Sườn Nướng Cầu Bè','Phở Bò Hồng Giang Nha Trang','Bún Cá Sứa Cô Ba',
        'Nem Nướng Ninh Hòa Đặng Quyên','Lẩu Bò Nướng Bà Năm','Bánh Căn Hải Sản 23/10',
        'Quán Nhậu Hải Sản Bờ Kè Sông Cái','Bún Bò Huế O Lan','Cơm Bình Dân Vĩnh Thạnh',
        'Quán Cháo Lòng Phương Sài','Tiệm Bánh Mì & Xôi Cô Hương','Nhà Hàng Hải Sản Biển Đông',
        'Khách Sạn Mini Ánh Dương','Bếp Ăn Công Nhân Cụm CN Diên Phú','Quán Mì Quảng Cô Tư',
        'Lẩu Nướng Không Khói 79','Cơm Gà Xối Mỡ Lê Hồng Phong','Quán Ốc & Hải Sản Đêm Tháp Bà',
        'Cơm Niêu Hương Quê Tây Nha Trang','Bún Chả Cá Nguyên Loan','Quán Hủ Tiếu Mực Ông Tám',
        'Cà Phê & Điểm Tâm Sáng Phố Biển','Quán Bánh Xèo Chảo Tôm Mực 85','Bò Né 3 Ngon Thái Nguyên',
        'Quán Phở Khô Gia Lai Ngọc Hiệp','Cơm Văn Phòng Cô Sáu','Nhà Hàng Tiệc Cưới Hoàng Gia',
        'Quán Bún Đậu Mắm Tôm Phố Cổ','Lẩu Dê Tươi Vĩnh Ngọc','Quán Chay Bồ Đề Tâm'
    ];
    vl_names TEXT[] := ARRAY[
        'Anh Tuấn (khách ghé quầy)','Chị Hạnh (phòng trọ Cầu Bè)','Anh Phong (công trình Vĩnh Điềm Trung)',
        'Chị Trang (khách thuê căn hộ Mường Thanh)','Anh Khanh (khách vãng lai)','Chị Vy (tiệm tạp hóa nhỏ)',
        'Anh Đạt (xe tải giao hàng ghé mua)','Chị Nga (nhà trọ đường 23/10)','Anh Quân (khách du lịch tự túc)',
        'Chị Thảo (khách mới chuyển trọ)'
    ];
    streets TEXT[] := ARRAY[
        'Cầu Bè, phường Tây Nha Trang','Đường 23/10, xã Vĩnh Thạnh, Nha Trang',
        'Lương Định Của, xã Vĩnh Ngọc, Nha Trang','Lê Hồng Phong, phường Phước Hải, Nha Trang',
        'Thái Nguyên, phường Phương Sài, Nha Trang','Võ Nguyên Giáp, xã Vĩnh Trung, Nha Trang',
        'Nguyễn Thị Minh Khai, phường Tân Lập, Nha Trang','2 Tháng 4, phường Vĩnh Hải, Nha Trang',
        'Quang Trung, phường Lộc Thọ, Nha Trang','Phạm Văn Đồng, phường Vĩnh Hòa, Nha Trang',
        'Nguyễn Xiển, xã Vĩnh Phương, Nha Trang','Phong Châu, KĐT Mỹ Gia, Nha Trang'
    ];
    prefixes TEXT[] := ARRAY['0905','0914','0935','0983','0976','0356','0389','0796','0834','0968'];
    i INT;
    v_code TEXT;
    v_phone TEXT;
    v_addr TEXT;
BEGIN
    -- 60 Khách lẻ (LE)
    FOR i IN 1..60 LOOP
        v_code := 'KH' || LPAD(i::TEXT, 4, '0');
        v_phone := prefixes[1 + ((i - 1) % 10)] || LPAD((100 + ((i * 37) % 899))::TEXT, 3, '0') || LPAD((100 + ((i * 53) % 899))::TEXT, 3, '0');
        v_addr := (12 + ((i * 17) % 340))::TEXT || ' ' || streets[1 + ((i - 1) % 12)];
        INSERT INTO customers (code, name, phone, address, group_code, allow_debt, debt_mode, concurrent_debt_threshold, consecutive_full_ontime_payments)
        VALUES (
            v_code, le_names[i], v_phone, v_addr, 'LE',
            (i <= 55),
            CASE WHEN i <= 10 THEN 'THEO_KY' ELSE 'TUNG_DON' END,
            CASE WHEN i % 5 = 0 THEN 2 ELSE 1 END,
            (i % 2)
        )
        ON CONFLICT (code) DO NOTHING;
    END LOOP;

    -- 30 Khách quán (QUAN)
    FOR i IN 1..30 LOOP
        v_code := 'KH' || LPAD((100 + i)::TEXT, 4, '0');
        v_phone := prefixes[1 + (((60 + i) - 1) % 10)] || LPAD((100 + (((60 + i) * 37) % 899))::TEXT, 3, '0') || LPAD((100 + (((60 + i) * 53) % 899))::TEXT, 3, '0');
        v_addr := (15 + ((i * 19) % 320))::TEXT || ' ' || streets[1 + ((i + 3) % 12)];
        INSERT INTO customers (code, name, phone, address, group_code, allow_debt, debt_mode, concurrent_debt_threshold, consecutive_full_ontime_payments)
        VALUES (
            v_code, quan_names[i], v_phone, v_addr, 'QUAN',
            TRUE,
            CASE WHEN i <= 8 THEN 'THEO_KY' ELSE 'TUNG_DON' END,
            CASE WHEN i <= 10 THEN 3 ELSE 2 END,
            (i % 2)
        )
        ON CONFLICT (code) DO NOTHING;
    END LOOP;

    -- 10 Khách vãng lai (VANG_LAI: allow_debt = FALSE, debt_mode = 'TUNG_DON')
    FOR i IN 1..10 LOOP
        v_code := 'KH' || LPAD((200 + i)::TEXT, 4, '0');
        v_phone := prefixes[1 + (((90 + i) - 1) % 10)] || LPAD((100 + (((90 + i) * 37) % 899))::TEXT, 3, '0') || LPAD((100 + (((90 + i) * 53) % 899))::TEXT, 3, '0');
        v_addr := (20 + ((i * 23) % 280))::TEXT || ' ' || streets[1 + ((i + 6) % 12)];
        INSERT INTO customers (code, name, phone, address, group_code, allow_debt, debt_mode, concurrent_debt_threshold, consecutive_full_ontime_payments)
        VALUES (v_code, vl_names[i], v_phone, v_addr, 'VANG_LAI', FALSE, 'TUNG_DON', 1, 0)
        ON CONFLICT (code) DO NOTHING;
    END LOOP;
END $$;

-- 6. Giá thỏa thuận cho 30 khách quán (rẻ hơn giá lẻ 20k/bình 12kg và 80k/bình 45kg)
INSERT INTO customer_product_prices (customer_id, product_id, unit_price, effective_from, effective_to, created_by, note)
SELECT c.id, p.id,
       CASE WHEN p.code = 'GAS12-PLX' THEN 595000 ELSE 2240000 END,
       CURRENT_DATE - INTERVAL '60 days', NULL, u.id, 'Giá thỏa thuận khách quán'
FROM customers c
JOIN products p ON p.code IN ('GAS12-PLX', 'GAS45-PLX')
CROSS JOIN (SELECT id FROM users WHERE username = 'admin' LIMIT 1) u
WHERE c.group_code = 'QUAN'
  AND NOT EXISTS (
      SELECT 1 FROM customer_product_prices cpp
      WHERE cpp.customer_id = c.id AND cpp.product_id = p.id
  );

-- 7. (Số dư vỏ mượn & lịch sử nhập kho đầu kỳ sẽ được đồng bộ 1:1 từ đơn hàng ngay ở bước 8 bên dưới)

-- 8. Đơn hàng, hóa đơn, công nợ, phiếu thu, biến động kho & nhật ký thao tác (35 ngày gần nhất tới hôm nay)
DO $$
DECLARE
    v_admin_id      UUID;
    v_manager_id    UUID;
    v_shipper_ids   UUID[];
    v_gas12_ids     UUID[];
    v_gas45_ids     UUID[];
    v_gao_ids       UUID[];
    v_nuoc_ids      UUID[];
    v_le_ids        UUID[];
    v_quan_ids      UUID[];
    v_vl_ids        UUID[];
    v_wh_gas        UUID;
    v_store_name    TEXT;
    v_store_addr    TEXT;
    v_store_phone   TEXT;
    v_store_tax     TEXT;

    i               INT;
    v_days_ago      INT;
    v_created_at    TIMESTAMPTZ;
    v_order_date    DATE;
    v_code          TEXT;
    v_inv_no        TEXT;
    v_cust_id       UUID;
    v_cust_name     TEXT;
    v_cust_addr     TEXT;
    v_cust_group    TEXT;
    v_cust_mode     TEXT;
    v_prod_id       UUID;
    v_prod_code     TEXT;
    v_prod_name     TEXT;
    v_brand_id      UUID;
    v_brand_name    TEXT;
    v_weight        NUMERIC(6,2);
    v_unit          TEXT;
    v_has_shell     BOOLEAN;
    v_unit_price    BIGINT;
    v_qty           BIGINT;
    v_goods         BIGINT;
    v_shell_qty     BIGINT;
    v_shell_price   BIGINT;
    v_shell_charge  BIGINT;
    v_buyback       BIGINT;
    v_total         BIGINT;
    v_payout        BIGINT;
    v_paid          BIGINT;
    v_debt          BIGINT;
    v_status        TEXT;
    v_pay_status    TEXT;
    v_fulfillment   TEXT;
    v_actor_id      UUID;
    v_shipper_id    UUID;
    v_order_id      UUID;
    v_item_id       UUID;
    v_inv_id        UUID;
    v_rev_id        UUID;
    v_rec_id        UUID;
    v_res_id        UUID;
    v_pay_id        UUID;
    v_due_date      DATE;
    v_cycle_id      UUID;
    v_open_batch_id UUID;
    v_seq           INT;
BEGIN
    IF EXISTS (SELECT 1 FROM orders WHERE code = 'DH-DEMO-001') THEN
        RETURN;
    END IF;

    SELECT id INTO v_admin_id FROM users WHERE username = 'admin' LIMIT 1;
    SELECT COALESCE((SELECT id FROM users WHERE username = 'manager' LIMIT 1), v_admin_id) INTO v_manager_id;
    SELECT id INTO v_wh_gas FROM warehouses WHERE code = 'WH-GAS' LIMIT 1;
    SELECT name, address, COALESCE(phone, ''), tax_code INTO v_store_name, v_store_addr, v_store_phone, v_store_tax
    FROM store_profile WHERE id = 1;

    SELECT array_agg(id ORDER BY full_name) INTO v_shipper_ids FROM delivery_persons WHERE is_active = TRUE;
    SELECT array_agg(p.id ORDER BY p.code) INTO v_gas12_ids FROM products p JOIN product_categories c ON c.id = p.category_id WHERE c.code = 'GAS_NHO';
    SELECT array_agg(p.id ORDER BY p.code) INTO v_gas45_ids FROM products p JOIN product_categories c ON c.id = p.category_id WHERE c.code = 'GAS_LON';
    SELECT array_agg(p.id ORDER BY p.code) INTO v_gao_ids FROM products p JOIN product_categories c ON c.id = p.category_id WHERE c.code = 'GAO';
    SELECT array_agg(p.id ORDER BY p.code) INTO v_nuoc_ids FROM products p JOIN product_categories c ON c.id = p.category_id WHERE c.code = 'NUOC';

    SELECT array_agg(id ORDER BY code) INTO v_le_ids FROM customers WHERE group_code = 'LE';
    SELECT array_agg(id ORDER BY code) INTO v_quan_ids FROM customers WHERE group_code = 'QUAN';
    SELECT array_agg(id ORDER BY code) INTO v_vl_ids FROM customers WHERE group_code = 'VANG_LAI';

    -- Tạo 60 đơn hoàn thành trải đều trong 35 ngày gần nhất (bao gồm 6 đơn hôm nay)
    FOR i IN 1..60 LOOP
        IF i <= 6 THEN
            v_days_ago := 0;
        ELSIF i <= 14 THEN
            v_days_ago := 1 + ((i - 7) % 3);
        ELSE
            v_days_ago := 4 + ((i * 7) % 31);
        END IF;

        v_order_date := CURRENT_DATE - v_days_ago;
        v_created_at := (v_order_date::timestamp + INTERVAL '8 hours' + ((i * 19) % 540) * INTERVAL '1 minute') AT TIME ZONE 'Asia/Ho_Chi_Minh';
        v_code := 'DH-DEMO-' || LPAD(i::TEXT, 3, '0');

        INSERT INTO invoice_number_counters (invoice_date, last_number, updated_at)
        VALUES (v_order_date, 1, now())
        ON CONFLICT (invoice_date) DO UPDATE SET last_number = invoice_number_counters.last_number + 1, updated_at = now()
        RETURNING last_number INTO v_seq;
        v_inv_no := to_char(v_order_date, 'YYYYMMDD') || '-' || LPAD(v_seq::TEXT, 3, '0');

        -- Chọn khách & sản phẩm đa dạng
        IF i % 10 = 0 THEN
            v_cust_id := v_vl_ids[1 + ((i / 10) % array_length(v_vl_ids, 1))];
        ELSIF i % 3 = 0 THEN
            v_cust_id := v_quan_ids[1 + ((i / 3) % array_length(v_quan_ids, 1))];
        ELSE
            v_cust_id := v_le_ids[1 + (i % array_length(v_le_ids, 1))];
        END IF;

        SELECT name, address, group_code, debt_mode INTO v_cust_name, v_cust_addr, v_cust_group, v_cust_mode
        FROM customers WHERE id = v_cust_id;

        IF v_cust_group = 'QUAN' AND i % 2 = 0 THEN
            v_prod_id := v_gas45_ids[1 + (i % array_length(v_gas45_ids, 1))];
            v_qty := 1 + (i % 3);
        ELSIF i % 5 = 1 THEN
            v_prod_id := v_gao_ids[1 + (i % array_length(v_gao_ids, 1))];
            v_qty := 2 + (i % 4);
        ELSIF i % 5 = 2 THEN
            v_prod_id := v_nuoc_ids[1 + (i % array_length(v_nuoc_ids, 1))];
            v_qty := 3 + (i % 5);
        ELSE
            v_prod_id := v_gas12_ids[1 + (i % array_length(v_gas12_ids, 1))];
            v_qty := CASE WHEN v_cust_group = 'QUAN' THEN 2 + (i % 3) ELSE 1 + (i % 2) END;
        END IF;

        SELECT p.code, p.name, p.brand_id, b.name, p.cylinder_weight_kg, p.unit, p.has_shell,
               COALESCE(
                   (SELECT cpp.unit_price FROM customer_product_prices cpp
                    WHERE cpp.customer_id = v_cust_id AND cpp.product_id = p.id
                      AND cpp.effective_from <= v_order_date
                      AND (cpp.effective_to IS NULL OR cpp.effective_to > v_order_date)
                    ORDER BY cpp.effective_from DESC LIMIT 1),
                   (SELECT pp.unit_price FROM product_prices pp WHERE pp.product_id = p.id ORDER BY pp.effective_from DESC LIMIT 1),
                   100000
               )
        INTO v_prod_code, v_prod_name, v_brand_id, v_brand_name, v_weight, v_unit, v_has_shell, v_unit_price
        FROM products p JOIN brands b ON b.id = p.brand_id WHERE p.id = v_prod_id;

        v_goods := v_qty * v_unit_price;
        v_shell_qty := CASE WHEN v_has_shell AND (i % 7 = 0) THEN 1 ELSE 0 END;
        v_shell_price := CASE WHEN NOT v_has_shell THEN NULL WHEN v_weight = 45 THEN 1500000 ELSE 250000 END;
        v_shell_charge := CASE WHEN v_shell_qty > 0 THEN v_shell_qty * v_shell_price ELSE 0 END;
        v_buyback := CASE WHEN i = 4 AND v_has_shell THEN 900000 ELSE 0 END;
        v_total := GREATEST(v_goods + v_shell_charge - v_buyback, 0);
        v_payout := GREATEST(v_buyback - v_goods - v_shell_charge, 0);

        v_actor_id := CASE WHEN i % 2 = 0 THEN v_manager_id ELSE v_admin_id END;
        v_fulfillment := CASE WHEN v_cust_group = 'VANG_LAI' OR i % 4 = 0 THEN 'PICKUP' ELSE 'DELIVERY' END;
        v_shipper_id := CASE WHEN v_fulfillment = 'DELIVERY' THEN v_shipper_ids[1 + (i % array_length(v_shipper_ids, 1))] ELSE NULL END;

        -- Phân bổ trạng thái thanh toán & công nợ thực tế
        IF v_cust_group = 'VANG_LAI' OR v_total = 0 OR (i % 3 <> 0) THEN
            v_paid := v_total;
            v_debt := 0;
            v_pay_status := 'PAID';
        ELSIF i % 6 = 0 THEN
            v_paid := ROUND(v_total * 0.4 / 10000.0) * 10000;
            v_debt := v_total - v_paid;
            v_pay_status := 'PARTIALLY_PAID';
        ELSE
            v_paid := 0;
            v_debt := v_total;
            v_pay_status := 'UNPAID';
        END IF;

        INSERT INTO orders (
            code, customer_id, created_by, order_status, payment_status, fulfillment_type,
            delivery_address_snapshot, note, goods_amount, shell_charge_amount,
            shell_buyback_credit_amount, total_amount, store_payout_amount,
            store_payout_confirmed_by, store_payout_confirmed_at, created_at, completed_at
        ) VALUES (
            v_code, v_cust_id, v_actor_id, 'COMPLETED', v_pay_status, v_fulfillment,
            CASE WHEN v_fulfillment = 'DELIVERY' THEN v_cust_addr ELSE NULL END,
            CASE WHEN i = 4 THEN 'Thu mua vỏ cũ khách thanh lý bếp' ELSE NULL END,
            v_goods, v_shell_charge, v_buyback, v_total, v_payout,
            CASE WHEN v_payout > 0 THEN v_actor_id ELSE NULL END,
            CASE WHEN v_payout > 0 THEN v_created_at + INTERVAL '15 minutes' ELSE NULL END,
            v_created_at, v_created_at + INTERVAL '20 minutes'
        ) RETURNING id INTO v_order_id;

        INSERT INTO order_items (
            order_id, product_id, product_code_snapshot, product_name_snapshot, brand_name_snapshot,
            cylinder_weight_kg_snapshot, unit_snapshot, quantity, original_requested_quantity,
            unit_price_snapshot, goods_amount, has_shell_snapshot, shell_quantity,
            shell_unit_price_snapshot, shell_charge_amount, created_at
        ) VALUES (
            v_order_id, v_prod_id, v_prod_code, v_prod_name, v_brand_name,
            v_weight, v_unit, v_qty, v_qty, v_unit_price, v_goods,
            v_has_shell, v_shell_qty, v_shell_price, v_shell_charge, v_created_at
        ) RETURNING id INTO v_item_id;

        IF v_shipper_id IS NOT NULL THEN
            INSERT INTO delivery_assignments (order_id, delivery_person_id, assigned_by, assigned_at)
            VALUES (v_order_id, v_shipper_id, v_actor_id, v_created_at + INTERVAL '2 minutes');
        END IF;

        IF v_has_shell AND (v_qty - v_shell_qty) > 0 THEN
            IF v_cust_group <> 'VANG_LAI' AND i IN (3, 9, 15, 21, 27, 33, 39, 45) THEN
                INSERT INTO order_shell_resolutions (
                    order_item_id, resolution_type, quantity, returned_brand_id,
                    returned_brand_name_snapshot, confirmed_by, confirmed_at
                ) VALUES (
                    v_item_id, 'BORROWED',
                    v_qty - v_shell_qty, v_brand_id, v_brand_name, v_actor_id, v_created_at + INTERVAL '18 minutes'
                ) RETURNING id INTO v_res_id;

                INSERT INTO borrowed_shell_balances (customer_id, cylinder_weight_kg, quantity_outstanding, updated_at)
                VALUES (v_cust_id, v_weight, v_qty - v_shell_qty, v_created_at + INTERVAL '18 minutes')
                ON CONFLICT (customer_id, cylinder_weight_kg)
                DO UPDATE SET quantity_outstanding = borrowed_shell_balances.quantity_outstanding + EXCLUDED.quantity_outstanding,
                              updated_at = GREATEST(borrowed_shell_balances.updated_at, EXCLUDED.updated_at);

                INSERT INTO borrowed_shell_transactions (
                    customer_id, cylinder_weight_kg, txn_type, quantity, source_resolution_id, actor_id, created_at
                ) VALUES (
                    v_cust_id, v_weight, 'LEND', v_qty - v_shell_qty, v_res_id, v_actor_id, v_created_at + INTERVAL '18 minutes'
                );
            ELSE
                INSERT INTO order_shell_resolutions (
                    order_item_id, resolution_type, quantity, returned_brand_id,
                    returned_brand_name_snapshot, confirmed_by, confirmed_at
                ) VALUES (
                    v_item_id, 'COLLECTED',
                    v_qty - v_shell_qty, v_brand_id, v_brand_name, v_actor_id, v_created_at + INTERVAL '18 minutes'
                );
            END IF;
        END IF;

        IF v_buyback > 0 THEN
            INSERT INTO order_shell_resolutions (
                order_item_id, resolution_type, quantity, returned_brand_id, returned_brand_name_snapshot,
                buyback_condition, buyback_unit_price_snapshot, adjustment_amount, confirmed_by, confirmed_at
            ) VALUES (
                v_item_id, 'BUYBACK', 6, v_brand_id, v_brand_name,
                'SAME_BRAND_NEW', 150000, -v_buyback, v_actor_id, v_created_at + INTERVAL '18 minutes'
            );
        END IF;

        INSERT INTO order_payment_confirmations (order_id, cash_received_amount, confirmed_by, confirmed_at)
        VALUES (v_order_id, v_paid, v_actor_id, v_created_at + INTERVAL '19 minutes');

        IF v_paid > 0 THEN
            INSERT INTO payments (order_id, customer_id, amount, method, received_by, received_at)
            VALUES (v_order_id, v_cust_id, v_paid, 'CASH', v_actor_id, v_created_at + INTERVAL '19 minutes');
        END IF;

        IF v_debt > 0 THEN
            v_cycle_id := NULL;
            IF v_cust_mode = 'THEO_KY' THEN
                v_due_date := (date_trunc('month', v_order_date) + INTERVAL '1 month - 1 day')::date;
                INSERT INTO debt_cycles (customer_id, cycle_start, cycle_due_date, status)
                VALUES (v_cust_id, date_trunc('month', v_order_date)::date, v_due_date, 'OPEN')
                ON CONFLICT (customer_id, cycle_start) DO NOTHING;
                SELECT id INTO v_cycle_id FROM debt_cycles WHERE customer_id = v_cust_id AND cycle_start = date_trunc('month', v_order_date)::date;
            ELSE
                -- Đa dạng các mốc hạn nợ cho khách TUNG_DON: quá hạn, đến hạn hôm nay, sắp đến hạn (1-3 ngày), chưa đến hạn
                IF i IN (12, 18, 24, 30) THEN
                    v_due_date := CURRENT_DATE - (2 + (i % 7));
                ELSIF i IN (15, 27) THEN
                    v_due_date := CURRENT_DATE;
                ELSIF i IN (6, 9, 21) THEN
                    v_due_date := CURRENT_DATE + (1 + (i % 3));
                ELSE
                    v_due_date := CURRENT_DATE + (5 + (i % 15));
                END IF;
            END IF;

            INSERT INTO receivables (
                order_id, customer_id, debt_cycle_id, amount_due, amount_paid, status, due_date,
                credit_limit_snapshot, outstanding_before_snapshot, outstanding_after_snapshot,
                over_limit_flag, concurrent_debt_count_snapshot, over_concurrent_threshold_flag, created_at
            ) VALUES (
                v_order_id, v_cust_id, v_cycle_id, v_debt, 0, 'OPEN', v_due_date,
                1000000, 0, v_debt, (v_debt > 1000000), 1, FALSE, v_created_at + INTERVAL '20 minutes'
            ) RETURNING id INTO v_rec_id;

            -- Tạo vài phiếu thu nợ phân bổ thực tế cho các đơn cũ
            IF i IN (33, 39, 45) THEN
                INSERT INTO payments (order_id, customer_id, amount, method, received_by, received_at)
                VALUES (v_order_id, v_cust_id, ROUND(v_debt * 0.5 / 10000.0) * 10000, 'CASH', v_actor_id, now() - INTERVAL '2 days')
                RETURNING id INTO v_pay_id;

                INSERT INTO payment_allocations (payment_id, receivable_id, amount_allocated)
                VALUES (v_pay_id, v_rec_id, ROUND(v_debt * 0.5 / 10000.0) * 10000);

                UPDATE receivables SET amount_paid = ROUND(v_debt * 0.5 / 10000.0) * 10000, status = 'PARTIALLY_PAID' WHERE id = v_rec_id;
            END IF;
        END IF;

        -- Hóa đơn chính thức + revision
        INSERT INTO invoices (order_id, invoice_number, status, created_at, issued_at)
        VALUES (v_order_id, v_inv_no, 'OFFICIAL', v_created_at, v_created_at + INTERVAL '20 minutes')
        RETURNING id INTO v_inv_id;

        INSERT INTO invoice_revisions (
            invoice_id, revision_no, revision_status, customer_name_snapshot, customer_address_snapshot,
            store_name_snapshot, store_address_snapshot, store_phone_snapshot, store_tax_code_snapshot,
            goods_amount, shell_charge_amount, shell_buyback_credit_amount, total_amount, store_payout_amount,
            created_by, created_at
        ) VALUES (
            v_inv_id, 1, 'OFFICIAL', v_cust_name, v_cust_addr,
            v_store_name, v_store_addr, v_store_phone, v_store_tax,
            v_goods, v_shell_charge, v_buyback, v_total, v_payout,
            v_actor_id, v_created_at + INTERVAL '20 minutes'
        ) RETURNING id INTO v_rev_id;

        UPDATE invoices SET current_revision_id = v_rev_id WHERE id = v_inv_id;

        INSERT INTO invoice_items (
            revision_id, line_no, line_type, source_order_item_id, product_code_snapshot, product_name_snapshot,
            brand_snapshot, size_snapshot, description_snapshot, unit_snapshot, quantity, unit_price, line_amount
        ) VALUES (
            v_rev_id, 1, 'PRODUCT', v_item_id, v_prod_code, v_prod_name,
            v_brand_name, v_weight, v_prod_name, v_unit, v_qty, v_unit_price, v_goods
        );

        -- Biến động kho xuất bán
        INSERT INTO inventory_movements (
            warehouse_id, movement_type, stock_type, product_id, quantity_delta,
            reference_type, reference_id, created_by, created_at, note
        )
        SELECT c.warehouse_id, 'BAN', 'FULL_PRODUCT', v_prod_id, -v_qty,
               'ORDER', v_order_id, v_actor_id, v_created_at + INTERVAL '20 minutes', 'Xuất bán đơn ' || v_code
        FROM products p JOIN product_categories c ON c.id = p.category_id WHERE p.id = v_prod_id;
    END LOOP;

    -- Tạo 4 đơn NHÁP hôm nay (trong đó đơn 1 đặt 6 bình GAS45-PV trong khi tồn 4 để demo duyệt xuất thiếu!)
    FOR i IN 1..4 LOOP
        v_order_date := CURRENT_DATE;
        v_created_at := now() - ((5 - i) * INTERVAL '25 minutes');
        v_code := 'DH-NHAP-00' || i;

        INSERT INTO invoice_number_counters (invoice_date, last_number, updated_at)
        VALUES (v_order_date, 1, now())
        ON CONFLICT (invoice_date) DO UPDATE SET last_number = invoice_number_counters.last_number + 1, updated_at = now()
        RETURNING last_number INTO v_seq;
        v_inv_no := to_char(v_order_date, 'YYYYMMDD') || '-' || LPAD(v_seq::TEXT, 3, '0');

        IF i = 1 THEN
            v_cust_id := v_quan_ids[1];
            SELECT id INTO v_prod_id FROM products WHERE code = 'GAS45-PV' LIMIT 1;
            v_qty := 6;
            v_fulfillment := 'DELIVERY';
        ELSIF i = 2 THEN
            v_cust_id := v_vl_ids[1];
            SELECT id INTO v_prod_id FROM products WHERE code = 'GAS12-PLX' LIMIT 1;
            v_qty := 1;
            v_fulfillment := 'PICKUP';
        ELSIF i = 3 THEN
            v_cust_id := v_le_ids[2];
            SELECT id INTO v_prod_id FROM products WHERE code = 'GAO-ST25-OC5' LIMIT 1;
            v_qty := 2;
            v_fulfillment := 'DELIVERY';
        ELSE
            v_cust_id := v_quan_ids[3];
            SELECT id INTO v_prod_id FROM products WHERE code = 'GAS12-SP' LIMIT 1;
            v_qty := 3;
            v_fulfillment := 'DELIVERY';
        END IF;

        SELECT name, address INTO v_cust_name, v_cust_addr FROM customers WHERE id = v_cust_id;
        SELECT p.code, p.name, b.name, p.cylinder_weight_kg, p.unit, p.has_shell,
               COALESCE((SELECT pp.unit_price FROM product_prices pp WHERE pp.product_id = p.id ORDER BY pp.effective_from DESC LIMIT 1), 100000)
        INTO v_prod_code, v_prod_name, v_brand_name, v_weight, v_unit, v_has_shell, v_unit_price
        FROM products p JOIN brands b ON b.id = p.brand_id WHERE p.id = v_prod_id;

        v_goods := v_qty * v_unit_price;
        v_shell_qty := CASE WHEN i = 2 THEN 1 ELSE 0 END;
        v_shell_price := CASE WHEN NOT v_has_shell THEN NULL WHEN v_weight = 45 THEN 1500000 ELSE 250000 END;
        v_shell_charge := CASE WHEN v_shell_qty > 0 THEN v_shell_qty * v_shell_price ELSE 0 END;
        v_total := v_goods + v_shell_charge;

        INSERT INTO orders (
            code, customer_id, created_by, order_status, payment_status, fulfillment_type,
            delivery_address_snapshot, note, goods_amount, shell_charge_amount,
            shell_buyback_credit_amount, total_amount, store_payout_amount, created_at
        ) VALUES (
            v_code, v_cust_id, v_manager_id, 'DRAFT', 'UNPAID', v_fulfillment,
            CASE WHEN v_fulfillment = 'DELIVERY' THEN v_cust_addr ELSE NULL END,
            CASE WHEN i = 1 THEN 'Quán cần gấp 6 bình 45kg (tồn kho hiện còn 4 bình — thử bấm Xác nhận để xem luồng thiếu hàng)' ELSE 'Đơn nháp chờ giao' END,
            v_goods, v_shell_charge, 0, v_total, 0, v_created_at
        ) RETURNING id INTO v_order_id;

        INSERT INTO order_items (
            order_id, product_id, product_code_snapshot, product_name_snapshot, brand_name_snapshot,
            cylinder_weight_kg_snapshot, unit_snapshot, quantity, original_requested_quantity,
            unit_price_snapshot, goods_amount, has_shell_snapshot, shell_quantity,
            shell_unit_price_snapshot, shell_charge_amount, created_at
        ) VALUES (
            v_order_id, v_prod_id, v_prod_code, v_prod_name, v_brand_name,
            v_weight, v_unit, v_qty, v_qty, v_unit_price, v_goods,
            v_has_shell, v_shell_qty, v_shell_price, v_shell_charge, v_created_at
        ) RETURNING id INTO v_item_id;

        IF v_fulfillment = 'DELIVERY' THEN
            INSERT INTO delivery_assignments (order_id, delivery_person_id, assigned_by, assigned_at)
            VALUES (v_order_id, v_shipper_ids[1 + (i % array_length(v_shipper_ids, 1))], v_manager_id, v_created_at);
        END IF;

        INSERT INTO invoices (order_id, invoice_number, status, created_at)
        VALUES (v_order_id, v_inv_no, 'PROVISIONAL', v_created_at) RETURNING id INTO v_inv_id;

        INSERT INTO invoice_revisions (
            invoice_id, revision_no, revision_status, customer_name_snapshot, customer_address_snapshot,
            store_name_snapshot, store_address_snapshot, store_phone_snapshot, store_tax_code_snapshot,
            goods_amount, shell_charge_amount, shell_buyback_credit_amount, total_amount, store_payout_amount,
            created_by, created_at
        ) VALUES (
            v_inv_id, 1, 'PROVISIONAL', v_cust_name, v_cust_addr,
            v_store_name, v_store_addr, v_store_phone, v_store_tax,
            v_goods, v_shell_charge, 0, v_total, 0, v_manager_id, v_created_at
        ) RETURNING id INTO v_rev_id;

        UPDATE invoices SET current_revision_id = v_rev_id WHERE id = v_inv_id;
    END LOOP;

    -- 1 đơn đã hủy hôm nay (hiển thị khi Admin lọc Đã hủy)
    v_cust_id := v_le_ids[5];
    SELECT id INTO v_prod_id FROM products WHERE code = 'NUOC-LV-19L' LIMIT 1;
    SELECT p.code, p.name, b.name, p.unit, 72000 INTO v_prod_code, v_prod_name, v_brand_name, v_unit, v_unit_price
    FROM products p JOIN brands b ON b.id = p.brand_id WHERE p.id = v_prod_id;
    INSERT INTO orders (
        code, customer_id, created_by, order_status, payment_status, fulfillment_type,
        note, goods_amount, shell_charge_amount, shell_buyback_credit_amount, total_amount,
        store_payout_amount, cancelled_by, cancelled_at, created_at
    ) VALUES (
        'DH-HUY-001', v_cust_id, v_manager_id, 'CANCELLED', 'UNPAID', 'PICKUP',
        'Khách hẹn sang ngày mai giao', 144000, 0, 0, 144000, 0, v_admin_id, now() - INTERVAL '40 minutes', now() - INTERVAL '1 hour'
    ) RETURNING id INTO v_order_id;
    INSERT INTO order_items (
        order_id, product_id, product_code_snapshot, product_name_snapshot, brand_name_snapshot,
        unit_snapshot, quantity, original_requested_quantity, unit_price_snapshot, goods_amount,
        has_shell_snapshot, shell_quantity, shell_charge_amount
    ) VALUES (
        v_order_id, v_prod_id, v_prod_code, v_prod_name, v_brand_name,
        v_unit, 2, 2, 72000, 144000, FALSE, 0, 0
    );

    -- Đồng bộ phiếu nhập kho đầu kỳ (40 ngày trước) để tổng cộng dồn inventory_movements = chính xác inventory_balances.full_quantity
    v_open_batch_id := gen_random_uuid();
    INSERT INTO inventory_movements (
        warehouse_id, movement_type, stock_type, product_id, quantity_delta,
        reference_type, reference_id, created_by, created_at, note
    )
    SELECT ib.warehouse_id, 'NHAP', 'FULL_PRODUCT', ib.product_id,
           ib.full_quantity + COALESCE((SELECT SUM(-m.quantity_delta) FROM inventory_movements m WHERE m.product_id = ib.product_id AND m.stock_type = 'FULL_PRODUCT'), 0),
           'STOCK_RECEIPT', v_open_batch_id, v_admin_id, now() - INTERVAL '40 days',
           'Chứng từ: PN-DAUKY-001 — Nhập tồn kho đầu kỳ Gas Gia Huy'
    FROM inventory_balances ib;

    -- Nhật ký thao tác mẫu (Audit Logs)
    INSERT INTO audit_logs (actor_user_id, action, entity_type, entity_id, after_data, created_at)
    VALUES
        (v_admin_id, 'SYSTEM_SEED', 'system_settings', 'global', '{"note":"Khởi tạo dữ liệu vận hành Gas Gia Huy Nha Trang (100 khách hàng, 24 sản phẩm, 65 đơn hàng)"}'::jsonb, now() - INTERVAL '2 days'),
        (v_admin_id, 'INVENTORY_RECEIVE', 'inventory', 'WH-GAS', '{"reference":"PN-2026-088","note":"Nhập lô Gas Petrolimex & Saigon Petro 12kg/45kg"}'::jsonb, now() - INTERVAL '1 day'),
        (v_manager_id, 'ORDER_CONFIRM', 'order', 'DH-DEMO-001', '{"status":"COMPLETED","method":"CASH"}'::jsonb, now() - INTERVAL '3 hours'),
        (v_manager_id, 'DEBT_PAYMENT', 'receivable', 'DH-DEMO-033', '{"method":"CASH","note":"Thu nợ định kỳ khách quán"}'::jsonb, now() - INTERVAL '2 hours'),
        (v_admin_id, 'ORDER_CANCEL', 'order', 'DH-HUY-001', '{"reason":"Khách hẹn sang ngày mai giao"}'::jsonb, now() - INTERVAL '40 minutes');
END $$;

COMMIT;
