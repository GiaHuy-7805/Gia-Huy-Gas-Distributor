import { getVietnamDateKey, shiftDateKey } from '../utils/format'
import { MOCK_STAFF } from './mockDirectory'
import type {
  Customer,
  DeliveryPerson,
  OrderDetail,
  OrderEvent,
  OrderLine,
  OrderPayment,
  Product,
  ShellPricing,
} from '../../features/orders/types'
import { refreshOrderAmounts } from '../../features/orders/lib/orderAmounts'
import { buildShellConfirmation, shellQuantityOf } from '../../features/orders/lib/shellPricing'
import { buildOrderLines, shellChargeOf, summarizeLines } from '../../features/orders/mocks/mockOrders'

/**
 * BỘ DỮ LIỆU VẬN HÀNH THỰC TẾ — Đại lý Gas Gia Huy (18/1 Cầu Bè, phường Tây Nha Trang, Khánh Hòa).
 * Dùng khi chạy giao diện thực tế (`npm run dev`, `MODE !== 'test'`).
 * - 14 thương hiệu & 24 sản phẩm thật tại thị trường Việt Nam (Gas 12kg/45kg, Gạo ST25/Lộc Trời/Vua Gạo/Nàng Hoa, Nước La Vie/Vĩnh Hảo/Vihawa/Ion-Life/Bidrico/Aquafina/Satori).
 * - 100 khách hàng tại Nha Trang – Khánh Hòa (60 LE, 30 QUAN có giá thỏa thuận, 10 VANG_LAI).
 * - 6 người giao hàng (5 đang làm, 1 đã nghỉ).
 * - ~90 đơn hàng thực tế trải dài 45 ngày gần nhất đến hôm nay (đơn nháp, hoàn thành, hủy, nợ quá hạn/đến hạn/sắp đến hạn, kỳ tháng, mượn vỏ, thu mua vỏ trả khách).
 */

export interface DemoBrandSeed {
  id: string
  code: string
  name: string
  description: string
}

export interface DemoCategorySeed {
  id: string
  code: 'GAS_LON' | 'GAS_NHO' | 'GAO' | 'NUOC'
  name: string
  warehouse: 'KHO_GAS' | 'KHO_GAO' | 'KHO_NUOC'
  description: string
}

export const DEMO_CATEGORIES: readonly DemoCategorySeed[] = [
  { id: 'cat-gas-lon', code: 'GAS_LON', name: 'Gas lớn (45kg)', warehouse: 'KHO_GAS', description: 'Bình gas công nghiệp 45kg cho quán ăn, nhà hàng, khách sạn.' },
  { id: 'cat-gas-nho', code: 'GAS_NHO', name: 'Gas nhỏ (12kg)', warehouse: 'KHO_GAS', description: 'Bình gas dân dụng 12kg cho hộ gia đình và quán nhỏ.' },
  { id: 'cat-gao', code: 'GAO', name: 'Gạo', warehouse: 'KHO_GAO', description: 'Gạo thơm đặc sản túi 5kg, bao 10kg, bao 25kg.' },
  { id: 'cat-nuoc', code: 'NUOC', name: 'Nước uống', warehouse: 'KHO_NUOC', description: 'Nước khoáng, nước tinh khiết, ion kiềm bình 19L–20L và thùng đóng chai.' },
]

export const DEMO_BRANDS: readonly DemoBrandSeed[] = [
  { id: 'br-petrolimex', code: 'PETROLIMEX', name: 'Petrolimex Gas', description: 'Tổng công ty Gas Petrolimex — chi nhánh Khánh Hòa.' },
  { id: 'br-saigon-petro', code: 'SAIGON_PETRO', name: 'Saigon Petro', description: 'Gas dân dụng và công nghiệp Saigon Petro (SP).' },
  { id: 'br-pvgas', code: 'PVGAS', name: 'PetroVietnam Gas', description: 'Tổng công ty Khí Việt Nam (PV Gas LPG).' },
  { id: 'br-giadinh', code: 'GIADINH_GAS', name: 'Gia Đình Gas', description: 'Thương hiệu Gia Đình Gas phổ biến tại miền Trung – Nam.' },
  { id: 'br-totalgas', code: 'TOTALGAS', name: 'TotalGas', description: 'Gas dân dụng TotalGas chính hãng.' },
  { id: 'br-ongcua', code: 'ONG_CUA', name: 'Gạo Ông Cua', description: 'Gạo đặc sản ST25 chính hãng Hồ Quang Trí (Sóc Trăng).' },
  { id: 'br-loctroi', code: 'LOC_TROI', name: 'Lộc Trời', description: 'Gạo đóng túi Hạt Ngọc Trời — Tập đoàn Lộc Trời.' },
  { id: 'br-vuagao', code: 'VUA_GAO', name: 'Vua Gạo', description: 'Gạo sạch đóng túi Vua Gạo (ST25, Thơm Thái).' },
  { id: 'br-nanghoa', code: 'NANG_HOA', name: 'Gạo Nàng Hoa', description: 'Gạo Nàng Hoa dẻo thơm bao 10kg – 25kg.' },
  { id: 'br-lavie', code: 'LAVIE', name: 'La Vie', description: 'Nước khoáng thiên nhiên La Vie & La Vie Viva.' },
  { id: 'br-vinhhao', code: 'VINH_HAO', name: 'Vĩnh Hảo', description: 'Nước khoáng Vĩnh Hảo và nước tinh khiết Vihawa.' },
  { id: 'br-ionlife', code: 'ION_LIFE', name: 'Ion-Life', description: 'Nước uống ion kiềm cao cấp đóng bình 19L.' },
  { id: 'br-bidrico', code: 'BIDRICO', name: 'Bidrico', description: 'Nước tinh khiết Bidrico bình 19L phổ thông.' },
  { id: 'br-aquafina', code: 'AQUAFINA', name: 'Aquafina', description: 'Nước tinh khiết đóng chai Aquafina theo thùng.' },
  { id: 'br-satori', code: 'SATORI', name: 'Satori', description: 'Nước tinh khiết hoàn lưu khoáng Satori bình 20L.' },
]

export interface DemoProductMeta extends Product {
  brandId: string
  categoryId: string
  description: string
  oldPrice?: number
}

export function buildRealisticProducts(): DemoProductMeta[] {
  return [
    // Gas nhỏ 12kg (giá lẻ thị trường Khánh Hòa 2026: 595k – 620k)
    { id: 'p-gas12-plx', code: 'GAS12-PLX', name: 'Gas Petrolimex 12kg (van chụp)', brand: 'Petrolimex Gas', brandId: 'br-petrolimex', category: 'GAS_NHO', categoryId: 'cat-gas-nho', unit: 'bình', defaultPrice: 615_000, oldPrice: 595_000, hasContainer: true, stockFull: 28, stockEmpty: 14, description: 'Bình gas dân dụng Petrolimex 12kg chính hãng, màng co chống giả.' },
    { id: 'p-gas12-sp', code: 'GAS12-SP', name: 'Gas Saigon Petro 12kg (xám/đỏ)', brand: 'Saigon Petro', brandId: 'br-saigon-petro', category: 'GAS_NHO', categoryId: 'cat-gas-nho', unit: 'bình', defaultPrice: 605_000, oldPrice: 590_000, hasContainer: true, stockFull: 24, stockEmpty: 11, description: 'Bình gas Saigon Petro 12kg phổ biến cho hộ gia đình.' },
    { id: 'p-gas12-pv', code: 'GAS12-PV', name: 'Gas PetroVietnam 12kg (PV Gas)', brand: 'PetroVietnam Gas', brandId: 'br-pvgas', category: 'GAS_NHO', categoryId: 'cat-gas-nho', unit: 'bình', defaultPrice: 620_000, oldPrice: 600_000, hasContainer: true, stockFull: 7, stockEmpty: 9, description: 'Bình gas PV Gas LPG 12kg phân phối khu vực Khánh Hòa.' },
    { id: 'p-gas12-gd', code: 'GAS12-GD', name: 'Gas Gia Đình 12kg (xanh/vàng)', brand: 'Gia Đình Gas', brandId: 'br-giadinh', category: 'GAS_NHO', categoryId: 'cat-gas-nho', unit: 'bình', defaultPrice: 595_000, oldPrice: 580_000, hasContainer: true, stockFull: 19, stockEmpty: 8, description: 'Bình gas Gia Đình 12kg lửa xanh, tiết kiệm gas.' },
    { id: 'p-gas12-tt', code: 'GAS12-TT', name: 'Gas TotalGas 12kg', brand: 'TotalGas', brandId: 'br-totalgas', category: 'GAS_NHO', categoryId: 'cat-gas-nho', unit: 'bình', defaultPrice: 610_000, oldPrice: 595_000, hasContainer: true, stockFull: 6, stockEmpty: 5, description: 'Bình gas TotalGas 12kg tiêu chuẩn an toàn châu Âu.' },

    // Gas lớn 45kg (giá công nghiệp 2026: 2.250k – 2.350k)
    { id: 'p-gas45-plx', code: 'GAS45-PLX', name: 'Gas Petrolimex công nghiệp 45kg', brand: 'Petrolimex Gas', brandId: 'br-petrolimex', category: 'GAS_LON', categoryId: 'cat-gas-lon', unit: 'bình', defaultPrice: 2_320_000, oldPrice: 2_250_000, hasContainer: true, stockFull: 14, stockEmpty: 6, description: 'Bình gas công nghiệp 45kg chuyên dụng cho quán ăn, nhà hàng.' },
    { id: 'p-gas45-sp', code: 'GAS45-SP', name: 'Gas Saigon Petro công nghiệp 45kg', brand: 'Saigon Petro', brandId: 'br-saigon-petro', category: 'GAS_LON', categoryId: 'cat-gas-lon', unit: 'bình', defaultPrice: 2_280_000, oldPrice: 2_210_000, hasContainer: true, stockFull: 12, stockEmpty: 5, description: 'Bình gas công nghiệp Saigon Petro 45kg áp suất ổn định.' },
    { id: 'p-gas45-pv', code: 'GAS45-PV', name: 'Gas PetroVietnam công nghiệp 45kg', brand: 'PetroVietnam Gas', brandId: 'br-pvgas', category: 'GAS_LON', categoryId: 'cat-gas-lon', unit: 'bình', defaultPrice: 2_350_000, oldPrice: 2_280_000, hasContainer: true, stockFull: 4, stockEmpty: 3, description: 'Bình gas công nghiệp PV Gas 45kg cho bếp ăn lớn, khách sạn.' },
    { id: 'p-gas45-gd', code: 'GAS45-GD', name: 'Gas Gia Đình công nghiệp 45kg', brand: 'Gia Đình Gas', brandId: 'br-giadinh', category: 'GAS_LON', categoryId: 'cat-gas-lon', unit: 'bình', defaultPrice: 2_250_000, oldPrice: 2_190_000, hasContainer: true, stockFull: 10, stockEmpty: 4, description: 'Bình gas công nghiệp Gia Đình 45kg giá tối ưu cho quán bình dân.' },

    // Gạo (tính giá theo 1 kg, mặc định bán 1 bao chuẩn 25 kg, cho phép sớt lẻ bất kỳ số kg)
    { id: 'p-gao-st25-oc5', code: 'GAO-ST25-OC5', name: 'Gạo ST25 Ông Cua', brand: 'Gạo Ông Cua', brandId: 'br-ongcua', category: 'GAO', categoryId: 'cat-gao', unit: 'kg', defaultPrice: 43_000, oldPrice: 41_000, hasContainer: false, stockFull: 170, stockEmpty: null, description: 'Gạo đặc sản ST25 chính hãng Hồ Quang Trí, bán theo kg (chuẩn bao 25kg).' },
    { id: 'p-gao-st25-vg5', code: 'GAO-ST25-VG5', name: 'Gạo Vua Gạo ST25', brand: 'Vua Gạo', brandId: 'br-vuagao', category: 'GAO', categoryId: 'cat-gao', unit: 'kg', defaultPrice: 37_000, oldPrice: 35_600, hasContainer: false, stockFull: 130, stockEmpty: null, description: 'Gạo thơm ST25 Vua Gạo sạch, bán theo kg (chuẩn bao 25kg).' },
    { id: 'p-gao-hnt-tl5', code: 'GAO-HNT-TL5', name: 'Gạo Hạt Ngọc Trời Thiên Long', brand: 'Lộc Trời', brandId: 'br-loctroi', category: 'GAO', categoryId: 'cat-gao', unit: 'kg', defaultPrice: 26_000, oldPrice: 25_000, hasContainer: false, stockFull: 210, stockEmpty: null, description: 'Gạo thơm dẻo Lộc Trời chuẩn SRP, bán theo kg (chuẩn bao 25kg).' },
    { id: 'p-gao-hnt-bd5', code: 'GAO-HNT-BD5', name: 'Gạo Hạt Ngọc Trời Bắc Đẩu', brand: 'Lộc Trời', brandId: 'br-loctroi', category: 'GAO', categoryId: 'cat-gao', unit: 'kg', defaultPrice: 31_000, oldPrice: 29_600, hasContainer: false, stockFull: 40, stockEmpty: null, description: 'Gạo thơm dẻo cao cấp Hạt Ngọc Trời Bắc Đẩu, bán theo kg (chuẩn bao 25kg).' },
    { id: 'p-gao-nh-10', code: 'GAO-NH-10', name: 'Gạo Nàng Hoa', brand: 'Gạo Nàng Hoa', brandId: 'br-nanghoa', category: 'GAO', categoryId: 'cat-gao', unit: 'kg', defaultPrice: 22_000, oldPrice: 21_000, hasContainer: false, stockFull: 250, stockEmpty: null, description: 'Gạo Nàng Hoa hạt dài dẻo ngọt, bán theo kg (chuẩn bao 25kg).' },
    { id: 'p-gao-nh-25', code: 'GAO-NH-25', name: 'Gạo Nàng Hoa (cho quán)', brand: 'Gạo Nàng Hoa', brandId: 'br-nanghoa', category: 'GAO', categoryId: 'cat-gao', unit: 'kg', defaultPrice: 21_200, oldPrice: 20_600, hasContainer: false, stockFull: 375, stockEmpty: null, description: 'Gạo Nàng Hoa chuẩn bao 25kg cho quán cơm, cho phép sớt lẻ theo kg.' },
    { id: 'p-gao-tt-10', code: 'GAO-TT-10', name: 'Gạo Thơm Thái hạt dài', brand: 'Vua Gạo', brandId: 'br-vuagao', category: 'GAO', categoryId: 'cat-gao', unit: 'kg', defaultPrice: 20_000, oldPrice: 19_500, hasContainer: false, stockFull: 300, stockEmpty: null, description: 'Gạo Thơm Thái mềm cơm, bán theo kg (chuẩn bao 25kg).' },

    // Nước uống đóng bình & thùng chai (giá thị trường 2026)
    { id: 'p-nuoc-lv-19', code: 'NUOC-LV-19L', name: 'Nước khoáng La Vie bình 19L', brand: 'La Vie', brandId: 'br-lavie', category: 'NUOC', categoryId: 'cat-nuoc', unit: 'bình', defaultPrice: 72_000, oldPrice: 68_000, hasContainer: false, stockFull: 55, stockEmpty: null, description: 'Nước khoáng thiên nhiên La Vie 19L (úp máy / có vòi).' },
    { id: 'p-nuoc-lv-viva', code: 'NUOC-LV-VIVA', name: 'Nước tinh khiết La Vie Viva có vòi 18.5L', brand: 'La Vie', brandId: 'br-lavie', category: 'NUOC', categoryId: 'cat-nuoc', unit: 'bình', defaultPrice: 64_000, oldPrice: 60_000, hasContainer: false, stockFull: 48, stockEmpty: null, description: 'Nước tinh khiết La Vie Viva bình có vòi 18.5L.' },
    { id: 'p-nuoc-vh-20', code: 'NUOC-VH-20L', name: 'Nước khoáng Vĩnh Hảo bình 20L', brand: 'Vĩnh Hảo', brandId: 'br-vinhhao', category: 'NUOC', categoryId: 'cat-nuoc', unit: 'bình', defaultPrice: 75_000, oldPrice: 72_000, hasContainer: false, stockFull: 40, stockEmpty: null, description: 'Nước khoáng thiên nhiên Vĩnh Hảo bình 20L.' },
    { id: 'p-nuoc-vhw-20', code: 'NUOC-VHW-20L', name: 'Nước tinh khiết Vihawa bình 20L', brand: 'Vĩnh Hảo', brandId: 'br-vinhhao', category: 'NUOC', categoryId: 'cat-nuoc', unit: 'bình', defaultPrice: 62_000, oldPrice: 58_000, hasContainer: false, stockFull: 65, stockEmpty: null, description: 'Nước tinh khiết Vihawa do Vĩnh Hảo sản xuất, bình 20L.' },
    { id: 'p-nuoc-il-19', code: 'NUOC-IL-19L', name: 'Nước ion kiềm Ion-Life bình 19L', brand: 'Ion-Life', brandId: 'br-ionlife', category: 'NUOC', categoryId: 'cat-nuoc', unit: 'bình', defaultPrice: 76_000, oldPrice: 72_000, hasContainer: false, stockFull: 9, stockEmpty: null, description: 'Nước uống ion kiềm tự nhiên Ion-Life bình 19L.' },
    { id: 'p-nuoc-bd-19', code: 'NUOC-BD-19L', name: 'Nước tinh khiết Bidrico bình 19L', brand: 'Bidrico', brandId: 'br-bidrico', category: 'NUOC', categoryId: 'cat-nuoc', unit: 'bình', defaultPrice: 42_000, oldPrice: 40_000, hasContainer: false, stockFull: 72, stockEmpty: null, description: 'Nước tinh khiết Bidrico bình 19L giá tiết kiệm.' },
    { id: 'p-nuoc-aqf-500', code: 'NUOC-AQF-500', name: 'Nước Aquafina thùng 24 chai 500ml', brand: 'Aquafina', brandId: 'br-aquafina', category: 'NUOC', categoryId: 'cat-nuoc', unit: 'thùng', defaultPrice: 102_000, oldPrice: 98_000, hasContainer: false, stockFull: 38, stockEmpty: null, description: 'Thùng 24 chai nước tinh khiết Aquafina 500ml cho quán ăn, văn phòng.' },
    { id: 'p-nuoc-str-20', code: 'NUOC-STR-20L', name: 'Nước khoáng Satori bình 20L', brand: 'Satori', brandId: 'br-satori', category: 'NUOC', categoryId: 'cat-nuoc', unit: 'bình', defaultPrice: 60_000, oldPrice: 58_000, hasContainer: false, stockFull: 32, stockEmpty: null, description: 'Nước uống hoàn lưu khoáng Satori bình 20L.' },
  ]
}

export function buildRealisticDeliveryPeople(): DeliveryPerson[] {
  return [
    { id: 'dp-tai', fullName: 'Phạm Văn Tài', status: 'DANG_LAM', phone: '0905 312 488' },
    { id: 'dp-khoa', fullName: 'Võ Minh Khoa', status: 'DANG_LAM', phone: '0934 721 105' },
    { id: 'dp-nam', fullName: 'Nguyễn Hoàng Nam', status: 'DANG_LAM', phone: '0987 440 219' },
    { id: 'dp-bao', fullName: 'Trần Quốc Bảo', status: 'DANG_LAM', phone: '0356 812 904' },
    { id: 'dp-hung', fullName: 'Lê Thanh Hùng', status: 'DANG_LAM', phone: '0389 205 631' },
    { id: 'dp-loc', fullName: 'Đặng Hữu Lộc', status: 'DA_NGHI', phone: '0914 662 309' },
  ]
}

/* ------------------------------------------------------------------ 100 Khách hàng Nha Trang */

const LE_NAMES: readonly string[] = [
  'Nguyễn Thị Hoa', 'Trần Văn Minh', 'Lê Thị Mai', 'Phạm Quang Hải', 'Huỳnh Thị Lan',
  'Võ Thanh Tùng', 'Đặng Thị Thu Thảo', 'Bùi Văn Dũng', 'Đỗ Thị Ngọc Ánh', 'Ngô Minh Tuấn',
  'Dương Thị Kim Oanh', 'Lý Hoàng Phúc', 'Phan Thị Tuyết Nhung', 'Trịnh Văn Kiên', 'Mai Thị Thanh Hằng',
  'Nguyễn Văn Toàn', 'Trần Thị Mỹ Duyên', 'Lê Quang Vinh', 'Phạm Thị Hồng Nhung', 'Vũ Đức Anh',
  'Hoàng Thị Bích Ngọc', 'Tạ Văn Sơn', 'Châu Thị Cẩm Tú', 'Đoàn Minh Nhật', 'Tống Thị Kim Loan',
  'Nguyễn Hữu Phước', 'Trần Ngọc Trâm', 'Lê Văn Thành', 'Phạm Thị Yến Nhi', 'Hồ Quốc Khánh',
  'Đinh Thị Mỹ Linh', 'Cao Văn Hậu', 'Lương Thị Thu Hiền', 'Trương Minh Quân', 'Nguyễn Thị Thanh Tâm',
  'Võ Thị Phương Thảo', 'Bùi Đức Thắng', 'Đặng Văn Cường', 'Phùng Thị Minh Châu', 'Lâm Hoàng Long',
  'Nguyễn Thị Thu Hà', 'Trần Quốc Huy', 'Lê Thị Kiều Diễm', 'Phạm Văn Lợi', 'Huỳnh Minh Trí',
  'Ngô Thị Thanh Vân', 'Đỗ Văn Nghĩa', 'Phan Quốc Đạt', 'Trịnh Thị Hồng Hạnh', 'Mai Văn Trung',
  'Nguyễn Ngọc Bảo Trân', 'Trần Công Danh', 'Lê Thị Xuân Hương', 'Phạm Minh Hiếu', 'Võ Thị Mỹ Hạnh',
  'Hoàng Văn Lâm', 'Đoàn Thị Như Ý', 'Tô Văn Bình', 'Nguyễn Thị Diễm My', 'Lý Văn Khải',
]

const QUAN_NAMES: readonly string[] = [
  'Quán Cơm Tấm Sườn Nướng Cầu Bè', 'Phở Bò Hồng Giang Nha Trang', 'Bún Cá Sứa Cô Ba',
  'Nem Nướng Ninh Hòa Đặng Quyên', 'Lẩu Bò Nướng Bà Năm', 'Bánh Căn Hải Sản 23/10',
  'Quán Nhậu Hải Sản Bờ Kè Sông Cái', 'Bún Bò Huế O Lan', 'Cơm Bình Dân Vĩnh Thạnh',
  'Quán Cháo Lòng Phương Sài', 'Tiệm Bánh Mì & Xôi Cô Hương', 'Nhà Hàng Hải Sản Biển Đông',
  'Khách Sạn Mini Ánh Dương', 'Bếp Ăn Công Nhân Cụm CN Diên Phú', 'Quán Mì Quảng Cô Tư',
  'Lẩu Nướng Không Khói 79', 'Cơm Gà Xối Mỡ Lê Hồng Phong', 'Quán Ốc & Hải Sản Đêm Tháp Bà',
  'Cơm Niêu Hương Quê Tây Nha Trang', 'Bún Chả Cá Nguyên Loan', 'Quán Hủ Tiếu Mực Ông Tám',
  'Cà Phê & Điểm Tâm Sáng Phố Biển', 'Quán Bánh Xèo Chảo Tôm Mực 85', 'Bò Né 3 Ngon Thái Nguyên',
  'Quán Phở Khô Gia Lai Ngọc Hiệp', 'Cơm Văn Phòng Cô Sáu', 'Nhà Hàng Tiệc Cưới Hoàng Gia',
  'Quán Bún Đậu Mắm Tôm Phố Cổ', 'Lẩu Dê Tươi Vĩnh Ngọc', 'Quán Chay Bồ Đề Tâm',
]

const VANG_LAI_NAMES: readonly string[] = [
  'Anh Tuấn (khách ghé quầy)', 'Chị Hạnh (phòng trọ Cầu Bè)', 'Anh Phong (công trình Vĩnh Điềm Trung)',
  'Chị Trang (khách thuê căn hộ Mường Thanh)', 'Anh Khanh (khách vãng lai)', 'Chị Vy (tiệm tạp hóa nhỏ)',
  'Anh Đạt (xe tải giao hàng ghé mua)', 'Chị Nga (nhà trọ đường 23/10)', 'Anh Quân (khách du lịch tự túc)',
  'Chị Thảo (khách mới chuyển trọ)',
]

const STREETS: readonly string[] = [
  'Cầu Bè, phường Tây Nha Trang',
  'Đường 23/10, xã Vĩnh Thạnh, Nha Trang',
  'Lương Định Của, xã Vĩnh Ngọc, Nha Trang',
  'Lê Hồng Phong, phường Phước Hải, Nha Trang',
  'Thái Nguyên, phường Phương Sài, Nha Trang',
  'Võ Nguyên Giáp, xã Vĩnh Trung, Nha Trang',
  'Nguyễn Thị Minh Khai, phường Tân Lập, Nha Trang',
  '2 Tháng 4, phường Vĩnh Hải, Nha Trang',
  'Quang Trung, phường Lộc Thọ, Nha Trang',
  'Phạm Văn Đồng, phường Vĩnh Hòa, Nha Trang',
  'Nguyễn Xiển, xã Vĩnh Phương, Nha Trang',
  'Phong Châu, khu đô thị Mỹ Gia, Nha Trang',
  'Trần Quý Cáp, phường Vạn Thắng, Nha Trang',
  'Đồng Nai, phường Phước Hải, Nha Trang',
  'Vân Đồn, phường Phước Hòa, Nha Trang',
  'Bình Tân, phường Vĩnh Trường, Nha Trang',
]

const PHONE_PREFIXES = ['0905', '0914', '0935', '0983', '0976', '0356', '0389', '0796', '0834', '0968'] as const

function makePhone(index: number): string {
  const prefix = PHONE_PREFIXES[index % PHONE_PREFIXES.length]!
  const mid = String(100 + ((index * 37 + 123) % 899)).padStart(3, '0')
  const tail = String(100 + ((index * 53 + 247) % 899)).padStart(3, '0')
  return `${prefix} ${mid} ${tail}`
}

function makeAddress(index: number): string {
  const num = 12 + ((index * 17) % 340)
  const alley = index % 4 === 0 ? `/${1 + (index % 9)}` : ''
  return `${num}${alley} ${STREETS[index % STREETS.length]!}`
}

export function buildRealisticCustomers(): Customer[] {
  const today = getVietnamDateKey()
  const validFrom = shiftDateKey(today, -120)
  const customers: Customer[] = []

  // 60 Khách lẻ (LE: KH0001 – KH0060)
  LE_NAMES.forEach((name, idx) => {
    const num = idx + 1
    const monthly = idx < 10 // 10 hộ gia đình thân thiết dùng chế độ kỳ tháng
    const allowCredit = idx < 55 // 5 khách đang tắt quyền mua nợ
    customers.push({
      id: `c-le-${String(num).padStart(3, '0')}`,
      code: `KH${String(num).padStart(4, '0')}`,
      name,
      phone: makePhone(idx),
      address: makeAddress(idx),
      group: 'LE',
      isNew: idx >= 54,
      allowCredit,
      creditLimit: 1_000_000,
      debtMode: monthly ? 'THEO_KY' : 'TUNG_DON',
      concurrentDebtThreshold: idx % 5 === 0 ? 2 : 1,
      consecutiveFullOntimePayments: idx % 2,
      currentDebt: 0,
      borrowedContainers: 0,
      depositHeld: 0,
      debtPeriodDays: 30,
      negotiatedPrices: [],
    })
  })

  // 30 Khách quán (QUAN: KH0101 – KH0130) — có giá thỏa thuận theo sản phẩm
  QUAN_NAMES.forEach((name, idx) => {
    const num = 101 + idx
    const monthly = idx < 8 // 8 quán lớn chạy kỳ công nợ cuối tháng
    const discount12 = 15_000 + (idx % 5) * 5_000 // giảm 15k – 35k / bình 12kg
    const discount45 = 60_000 + (idx % 4) * 20_000 // giảm 60k – 120k / bình 45kg
    customers.push({
      id: `c-quan-${String(idx + 1).padStart(3, '0')}`,
      code: `KH${String(num).padStart(4, '0')}`,
      name,
      phone: makePhone(60 + idx),
      address: makeAddress(60 + idx),
      group: 'QUAN',
      isNew: false,
      allowCredit: true,
      creditLimit: 1_000_000,
      debtMode: monthly ? 'THEO_KY' : 'TUNG_DON',
      concurrentDebtThreshold: idx < 10 ? 3 : 2,
      consecutiveFullOntimePayments: idx % 2,
      currentDebt: 0,
      borrowedContainers: 0,
      depositHeld: 0,
      paymentTermDays: idx % 2 === 0 ? 15 : 30,
      negotiatedPrices: [
        { productId: 'p-gas12-plx', price: 615_000 - discount12, validFrom, validTo: null, note: 'Giá thỏa thuận khách quán' },
        { productId: 'p-gas12-sp', price: 605_000 - discount12, validFrom, validTo: null, note: 'Giá thỏa thuận khách quán' },
        { productId: 'p-gas45-plx', price: 2_320_000 - discount45, validFrom, validTo: null, note: 'Hợp đồng bình công nghiệp 45kg' },
        { productId: 'p-gas45-sp', price: 2_280_000 - discount45, validFrom, validTo: null, note: 'Hợp đồng bình công nghiệp 45kg' },
        ...(idx % 3 === 0 ? [{ productId: 'p-gao-nh-25', price: 505_000, validFrom, validTo: null, note: 'Giá sỉ gạo quán cơm' }] : []),
      ],
    })
  })

  // 10 Khách vãng lai (VANG_LAI: KH0201 – KH0210) — không nợ tiền, không nợ vỏ
  VANG_LAI_NAMES.forEach((name, idx) => {
    const num = 201 + idx
    customers.push({
      id: `c-vl-${String(idx + 1).padStart(3, '0')}`,
      code: `KH${String(num).padStart(4, '0')}`,
      name,
      phone: makePhone(90 + idx),
      address: makeAddress(90 + idx),
      group: 'VANG_LAI',
      isNew: true,
      allowCredit: false,
      creditLimit: 0,
      debtMode: 'TUNG_DON',
      concurrentDebtThreshold: 1,
      consecutiveFullOntimePayments: 0,
      currentDebt: 0,
      borrowedContainers: 0,
      depositHeld: 0,
      negotiatedPrices: [],
    })
  })

  return customers
}

/* ------------------------------------------------------------------ ~90 Đơn hàng vận hành 45 ngày */

interface OrderBlueprint {
  daysAgo: number
  hour: number
  customerIdx: number
  items: { productId: string; qty: number; shellCount?: number }[]
  delivery: boolean
  shipperIdx?: number
  status: 'NHAP' | 'HOAN_THANH' | 'HUY'
  shellMode?: 'exchange' | 'buy' | 'borrow' | 'buyback_payout'
  payRatio?: number // 1 = đủ, 0 = nợ hết, 0.5 = trả nửa
  dueOffsetDays?: number // so với hôm nay (âm = quá hạn, 0 = hôm nay, 1..3 = sắp đến hạn)
  partialDebtCollected?: number
  returnedBorrowed?: number
  note?: string
}

function isoAt(dateKey: string, hour: number, minute: number): string {
  return `${dateKey}T${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}:00+07:00`
}

export function buildRealisticOrders(ctx: {
  customers: readonly Customer[]
  products: readonly Product[]
  deliveryPeople: readonly DeliveryPerson[]
  pricing: ShellPricing
}): OrderDetail[] {
  const today = getVietnamDateKey()
  const { customers, products, deliveryPeople, pricing } = ctx

  const blueprints: OrderBlueprint[] = [
    // ===== HÔM NAY (daysAgo = 0): 5 NHÁP + 6 HOÀN THÀNH + 1 HỦY =====
    { daysAgo: 0, hour: 8, customerIdx: 60, items: [{ productId: 'p-gas45-plx', qty: 2, shellCount: 0 }, { productId: 'p-gao-nh-25', qty: 2 }], delivery: true, shipperIdx: 0, status: 'NHAP', note: 'Giao trước 10h cho bếp trưa' },
    { daysAgo: 0, hour: 9, customerIdx: 0, items: [{ productId: 'p-gas12-plx', qty: 1, shellCount: 0 }, { productId: 'p-nuoc-lv-19', qty: 2 }], delivery: true, shipperIdx: 1, status: 'NHAP', note: 'Đổi vỏ bình cũ Petrolimex' },
    { daysAgo: 0, hour: 10, customerIdx: 64, items: [{ productId: 'p-gas45-pv', qty: 6, shellCount: 0 }], delivery: true, shipperIdx: 2, status: 'NHAP', note: 'Đơn đặt 6 bình (kho còn 4 — dùng để demo duyệt thiếu hàng & đơn bổ sung)' },
    { daysAgo: 0, hour: 11, customerIdx: 90, items: [{ productId: 'p-gas12-sp', qty: 1, shellCount: 1 }, { productId: 'p-gao-st25-oc5', qty: 1 }], delivery: false, status: 'NHAP', note: 'Khách vãng lai mua kèm vỏ mới tại quầy' },
    { daysAgo: 0, hour: 13, customerIdx: 12, items: [{ productId: 'p-gao-hnt-tl5', qty: 2 }, { productId: 'p-nuoc-vhw-20', qty: 3 }], delivery: true, shipperIdx: 3, status: 'NHAP' },

    // 6 đơn hoàn thành hôm nay (doanh thu hôm nay + đa dạng tình huống)
    { daysAgo: 0, hour: 7, customerIdx: 61, items: [{ productId: 'p-gas45-sp', qty: 2, shellCount: 0 }, { productId: 'p-nuoc-aqf-500', qty: 3 }], delivery: true, shipperIdx: 0, status: 'HOAN_THANH', shellMode: 'exchange', payRatio: 1 },
    { daysAgo: 0, hour: 8, customerIdx: 62, items: [{ productId: 'p-gas12-plx', qty: 3, shellCount: 0 }, { productId: 'p-gao-nh-25', qty: 1 }], delivery: true, shipperIdx: 1, status: 'HOAN_THANH', shellMode: 'borrow', payRatio: 0.5, dueOffsetDays: 15 },
    { daysAgo: 0, hour: 9, customerIdx: 2, items: [{ productId: 'p-gas12-gd', qty: 1, shellCount: 1 }, { productId: 'p-nuoc-bd-19', qty: 2 }], delivery: true, shipperIdx: 2, status: 'HOAN_THANH', shellMode: 'buy', payRatio: 1 },
    { daysAgo: 0, hour: 10, customerIdx: 63, items: [{ productId: 'p-gas12-sp', qty: 1, shellCount: 0 }], delivery: false, status: 'HOAN_THANH', shellMode: 'buyback_payout', payRatio: 1, note: 'Khách thanh lý 5 vỏ 12kg cũ, cửa hàng trả lại phần chênh' },
    { daysAgo: 0, hour: 11, customerIdx: 15, items: [{ productId: 'p-gas12-plx', qty: 1, shellCount: 0 }, { productId: 'p-gao-st25-vg5', qty: 2 }, { productId: 'p-nuoc-lv-viva', qty: 2 }], delivery: true, shipperIdx: 4, status: 'HOAN_THANH', shellMode: 'exchange', payRatio: 1 },
    { daysAgo: 0, hour: 12, customerIdx: 91, items: [{ productId: 'p-gao-tt-10', qty: 1 }, { productId: 'p-nuoc-vh-20', qty: 2 }], delivery: false, status: 'HOAN_THANH', payRatio: 1 },
    // 1 đơn hủy hôm nay (chỉ ADMIN thấy khi lọc Đã hủy)
    { daysAgo: 0, hour: 9, customerIdx: 5, items: [{ productId: 'p-gas12-sp', qty: 1, shellCount: 0 }], delivery: true, shipperIdx: 1, status: 'HUY', note: 'Khách báo hủy do đi vắng đột xuất' },

    // ===== NỢ QUÁ HẠN, ĐẾN HẠN HÔM NAY, SẮP ĐẾN HẠN (1–3 NGÀY) =====
    { daysAgo: 28, hour: 9, customerIdx: 65, items: [{ productId: 'p-gas45-plx', qty: 2, shellCount: 0 }], delivery: true, shipperIdx: 0, status: 'HOAN_THANH', shellMode: 'borrow', payRatio: 0.3, dueOffsetDays: -12, partialDebtCollected: 500_000, returnedBorrowed: 1 },
    { daysAgo: 25, hour: 10, customerIdx: 66, items: [{ productId: 'p-gas45-sp', qty: 1, shellCount: 0 }, { productId: 'p-gao-nh-25', qty: 2 }], delivery: true, shipperIdx: 1, status: 'HOAN_THANH', shellMode: 'exchange', payRatio: 0.4, dueOffsetDays: -8 },
    { daysAgo: 21, hour: 14, customerIdx: 14, items: [{ productId: 'p-gas12-plx', qty: 2, shellCount: 0 }, { productId: 'p-gao-st25-oc5', qty: 2 }], delivery: true, shipperIdx: 2, status: 'HOAN_THANH', shellMode: 'borrow', payRatio: 0, dueOffsetDays: -5 },
    { daysAgo: 19, hour: 15, customerIdx: 68, items: [{ productId: 'p-gas12-sp', qty: 4, shellCount: 0 }], delivery: true, shipperIdx: 5, status: 'HOAN_THANH', shellMode: 'borrow', payRatio: 0.25, dueOffsetDays: -3, returnedBorrowed: 2 },
    // Đến hạn HÔM NAY (dueOffsetDays = 0)
    { daysAgo: 15, hour: 8, customerIdx: 69, items: [{ productId: 'p-gas45-plx', qty: 1, shellCount: 0 }, { productId: 'p-nuoc-aqf-500', qty: 4 }], delivery: true, shipperIdx: 0, status: 'HOAN_THANH', shellMode: 'exchange', payRatio: 0.5, dueOffsetDays: 0 },
    { daysAgo: 15, hour: 11, customerIdx: 18, items: [{ productId: 'p-gas12-gd', qty: 2, shellCount: 0 }], delivery: true, shipperIdx: 3, status: 'HOAN_THANH', shellMode: 'exchange', payRatio: 0, dueOffsetDays: 0 },
    // Sắp đến hạn trong 1–3 ngày tới (DEBT_UPCOMING)
    { daysAgo: 13, hour: 9, customerIdx: 70, items: [{ productId: 'p-gas45-sp', qty: 1, shellCount: 0 }], delivery: true, shipperIdx: 1, status: 'HOAN_THANH', shellMode: 'borrow', payRatio: 0.4, dueOffsetDays: 1 },
    { daysAgo: 12, hour: 16, customerIdx: 71, items: [{ productId: 'p-gas12-plx', qty: 3, shellCount: 0 }, { productId: 'p-gao-nh-10', qty: 2 }], delivery: true, shipperIdx: 2, status: 'HOAN_THANH', shellMode: 'exchange', payRatio: 0.3, dueOffsetDays: 2 },
    { daysAgo: 10, hour: 10, customerIdx: 22, items: [{ productId: 'p-gas12-sp', qty: 1, shellCount: 0 }, { productId: 'p-gao-st25-oc5', qty: 2 }], delivery: true, shipperIdx: 4, status: 'HOAN_THANH', shellMode: 'exchange', payRatio: 0, dueOffsetDays: 3 },

    // ===== KHÁCH CHẾ ĐỘ KỲ THÁNG (THEO_KY): tháng trước còn nợ + tháng này gộp kỳ =====
    { daysAgo: 35, hour: 9, customerIdx: 60, items: [{ productId: 'p-gas45-plx', qty: 1, shellCount: 0 }], delivery: true, shipperIdx: 0, status: 'HOAN_THANH', shellMode: 'exchange', payRatio: 0.6 },
    { daysAgo: 6, hour: 8, customerIdx: 60, items: [{ productId: 'p-gas45-plx', qty: 2, shellCount: 0 }], delivery: true, shipperIdx: 0, status: 'HOAN_THANH', shellMode: 'exchange', payRatio: 0.5 },
    { daysAgo: 2, hour: 10, customerIdx: 60, items: [{ productId: 'p-gas12-plx', qty: 2, shellCount: 0 }, { productId: 'p-gao-nh-25', qty: 1 }], delivery: true, shipperIdx: 1, status: 'HOAN_THANH', shellMode: 'borrow', payRatio: 0 },
    { daysAgo: 5, hour: 14, customerIdx: 1, items: [{ productId: 'p-gas12-sp', qty: 1, shellCount: 0 }, { productId: 'p-nuoc-lv-19', qty: 2 }], delivery: true, shipperIdx: 2, status: 'HOAN_THANH', shellMode: 'exchange', payRatio: 0 },
    { daysAgo: 1, hour: 9, customerIdx: 1, items: [{ productId: 'p-gao-st25-vg5', qty: 2 }, { productId: 'p-nuoc-vhw-20', qty: 2 }], delivery: true, shipperIdx: 2, status: 'HOAN_THANH', payRatio: 0 },
  ]

  // Sinh thêm ~62 đơn lịch sử đều trong 44 ngày qua (mỗi ngày 1–2 đơn) để biểu đồ doanh thu & so sánh kỳ trước tự nhiên
  const gas12Ids = ['p-gas12-plx', 'p-gas12-sp', 'p-gas12-pv', 'p-gas12-gd', 'p-gas12-tt']
  const gas45Ids = ['p-gas45-plx', 'p-gas45-sp', 'p-gas45-pv', 'p-gas45-gd']
  const gaoIds = ['p-gao-st25-oc5', 'p-gao-st25-vg5', 'p-gao-hnt-tl5', 'p-gao-hnt-bd5', 'p-gao-nh-10', 'p-gao-nh-25', 'p-gao-tt-10']
  const nuocIds = ['p-nuoc-lv-19', 'p-nuoc-lv-viva', 'p-nuoc-vh-20', 'p-nuoc-vhw-20', 'p-nuoc-il-19', 'p-nuoc-bd-19', 'p-nuoc-aqf-500', 'p-nuoc-str-20']

  for (let d = 1; d <= 42; d += 1) {
    // 1 đơn khách quán / ngày
    const quanIdx = 60 + ((d * 3) % 30)
    const isBig = d % 2 === 0
    const gasProd = isBig ? gas45Ids[d % gas45Ids.length]! : gas12Ids[d % gas12Ids.length]!
    const qty = isBig ? 1 + (d % 2) : 2 + (d % 3)
    const extras: { productId: string; qty: number; shellCount?: number }[] = [{ productId: gasProd, qty, shellCount: 0 }]
    if (d % 3 === 0) extras.push({ productId: gaoIds[d % gaoIds.length]!, qty: 1 + (d % 2) })
    if (d % 2 === 1) extras.push({ productId: nuocIds[d % nuocIds.length]!, qty: 2 + (d % 4) })

    blueprints.push({
      daysAgo: d,
      hour: 8 + (d % 8),
      customerIdx: quanIdx,
      items: extras,
      delivery: true,
      shipperIdx: d > 20 && d % 7 === 0 ? 5 : d % 5, // có đơn cũ do người giao đã nghỉ thực hiện
      status: d === 11 || d === 27 ? 'HUY' : 'HOAN_THANH',
      shellMode: d % 6 === 0 ? 'borrow' : d % 11 === 0 ? 'buy' : 'exchange',
      payRatio: d % 9 === 0 ? 0.6 : 1,
      dueOffsetDays: d % 9 === 0 ? 10 : undefined,
      returnedBorrowed: d % 6 === 0 && d > 15 ? 1 : 0,
    })

    // Thêm 1 đơn khách lẻ hoặc vãng lai mỗi 2 ngày
    if (d % 2 === 0) {
      const custIdx = d % 10 === 0 ? 90 + ((d / 10) % 10) : (d * 2) % 60
      const gId = gas12Ids[(d + 1) % gas12Ids.length]!
      const nId = nuocIds[(d + 2) % nuocIds.length]!
      blueprints.push({
        daysAgo: d,
        hour: 13 + (d % 5),
        customerIdx: custIdx,
        items: [
          { productId: gId, qty: 1, shellCount: d % 8 === 0 ? 1 : 0 },
          { productId: nId, qty: 2 },
        ],
        delivery: custIdx < 90,
        shipperIdx: (d + 2) % 5,
        status: 'HOAN_THANH',
        shellMode: d % 8 === 0 ? 'buy' : 'exchange',
        payRatio: 1,
      })
    }
  }

  // Sắp xếp theo ngày tạo tăng dần để số hóa đơn YYYYMMDD-001 tăng đúng thứ tự từng ngày
  blueprints.sort((a, b) => b.daysAgo - a.daysAgo || a.hour - b.hour)

  const dailySeq = new Map<string, number>()
  const orders: OrderDetail[] = []

  for (const bp of blueprints) {
    const customer = customers[bp.customerIdx % customers.length]!
    const dateKey = shiftDateKey(today, -bp.daysAgo)
    const seq = (dailySeq.get(dateKey) ?? 0) + 1
    dailySeq.set(dateKey, seq)

    const dayCompact = dateKey.replaceAll('-', '')
    const invoiceNumber = `${dayCompact}-${String(seq).padStart(3, '0')}`
    const code = `DH-${dayCompact.slice(2)}-${String(seq).padStart(3, '0')}`
    const id = `ord-${dayCompact.slice(2)}-${String(seq).padStart(3, '0')}`
    const createdAt = isoAt(dateKey, bp.hour, (seq * 7) % 55)
    const completedAt = isoAt(dateKey, Math.min(20, bp.hour + 1), (seq * 11) % 55)
    const seller = seq % 3 === 0 ? MOCK_STAFF.admin : MOCK_STAFF.manager
    const dp = bp.delivery ? deliveryPeople[bp.shipperIdx ?? 0] : undefined
    const shipper = dp ? { id: dp.id, fullName: dp.fullName } : null

    const builtLines: OrderLine[] = buildOrderLines(
      customer,
      products,
      bp.items.map((it) => ({ product: it.productId, qty: it.qty })),
      pricing,
      id,
      dateKey,
    ).map((line, index) => {
      const spec = bp.items[index]
      if (!line.shell) return line
      const soldQty = spec?.shellCount ?? 0
      return { ...line, shell: { ...line.shell, soldQuantity: soldQty } }
    })

    const goodsAmount = builtLines.reduce((sum, l) => sum + l.lineAmount - l.discountAmount, 0)
    const shellChargeAmount = shellChargeOf(builtLines)
    const shellQuantity = shellQuantityOf(builtLines)
    const fulfillment = bp.delivery ? ('GIAO_TAN_NOI' as const) : ('TAI_CUA_HANG' as const)

    const events: OrderEvent[] = [
      { id: `${id}-e1`, type: 'TAO_DON', at: createdAt, actor: seller, description: `Tạo đơn nháp ${code}` },
    ]
    if (shipper) {
      events.push({ id: `${id}-e2`, type: 'PHAN_CONG_GIAO', at: createdAt, actor: seller, description: `Phân công người giao: ${shipper.fullName}` })
    }

    let order: OrderDetail = {
      id,
      code,
      createdAt,
      customer: { id: customer.id, name: customer.name, phone: customer.phone, group: customer.group },
      itemsSummary: summarizeLines(builtLines),
      shellStatus: shellQuantity > 0 ? 'CHUA_XAC_NHAN' : null,
      shellQuantity,
      totalAmount: goodsAmount + shellChargeAmount,
      paidAmount: 0,
      debtAmount: 0,
      storePayoutAmount: 0,
      storePayoutConfirmedAt: null,
      seller,
      shipper,
      fulfillment,
      status: 'NHAP',
      paymentStatus: 'CHUA_THANH_TOAN',
      paymentConfirmedAt: null,
      customerAddress: customer.address ?? '',
      deliveryAddress: bp.delivery ? (customer.address ?? null) : null,
      note: bp.note,
      lines: builtLines,
      subtotalAmount: goodsAmount,
      goodsAmount,
      discountAmount: 0,
      shellChargeAmount,
      shell: shellQuantity > 0
        ? { status: 'CHUA_XAC_NHAN', quantity: shellQuantity, confirmedAt: null, confirmedBy: null, allocations: [], borrowedQuantity: 0, buybacks: [] }
        : null,
      shellAdjustments: [],
      storePayout: null,
      payments: [],
      debtDueDate: null,
      debtPeriodDays: customer.group === 'LE' ? 30 : null,
      invoiceNumber,
      revisions: [{ revision: 1, at: createdAt, by: seller, totalAmount: goodsAmount + shellChargeAmount, lines: builtLines }],
      invoice: null,
      cancellation: null,
      events,
    }

    if (bp.status === 'HUY') {
      order = {
        ...order,
        status: 'HUY',
        cancellation: { reason: bp.note ?? 'Khách hủy đơn', cancelledAt: completedAt, cancelledBy: seller, cancelledFrom: 'NHAP' },
        events: [...order.events, { id: `${id}-eh`, type: 'HUY', at: completedAt, actor: seller, description: `Xóa đơn nháp: ${bp.note ?? 'Khách hủy đơn'}` }],
      }
    } else if (bp.status === 'HOAN_THANH') {
      if (shellQuantity > 0) {
        const allocations = builtLines
          .filter((l) => l.shell)
          .map((l) => {
            const buy = l.shell!.soldQuantity ?? 0
            const rest = Math.max(0, l.quantity - buy)
            const borrow = bp.shellMode === 'borrow' && customer.group !== 'VANG_LAI' ? rest : 0
            const exchange = rest - borrow
            return { lineId: l.id, size: l.shell!.size, buy, exchange, borrow }
          })
        const buybacks = bp.shellMode === 'buyback_payout'
          ? [{ size: 'NHO' as const, condition: 'CUNG_HANG_MOI' as const, quantity: 5 }]
          : []
        const confirmed = buildShellConfirmation(
          { allocations, buybacks },
          { orderId: id, lines: builtLines, pricing, customerGroup: customer.group, now: completedAt, by: seller },
        )
        if (confirmed.ok) {
          const returnedQty = bp.returnedBorrowed ? Math.min(bp.returnedBorrowed, confirmed.state.borrowedQuantity) : 0
          order = {
            ...order,
            shell: { ...confirmed.state, ...(returnedQty > 0 ? { returnedQuantity: returnedQty } : {}) },
            shellStatus: confirmed.state.status,
            shellAdjustments: confirmed.adjustments,
          }
        }
      }

      const preRefresh = refreshOrderAmounts(order, {
        group: customer.group,
        paymentTermDays: customer.paymentTermDays,
        debtPeriodDays: customer.debtPeriodDays,
      })

      const payRatio = customer.group === 'VANG_LAI' ? 1 : (bp.payRatio ?? 1)
      const initialCash = preRefresh.totalAmount === 0
        ? 0
        : payRatio >= 1
          ? preRefresh.totalAmount
          : Math.floor((preRefresh.totalAmount * payRatio) / 10_000) * 10_000

      const payments: OrderPayment[] = []
      if (initialCash > 0) {
        payments.push({
          id: `${id}-p1`,
          paidAt: completedAt,
          amount: initialCash,
          method: 'Tiền mặt',
          receivedBy: seller,
        })
      }
      if (bp.partialDebtCollected && bp.partialDebtCollected > 0 && initialCash + bp.partialDebtCollected < preRefresh.totalAmount) {
        const payDay = shiftDateKey(today, -Math.max(1, Math.floor(bp.daysAgo / 2)))
        payments.push({
          id: `${id}-dp-seed1`,
          paidAt: isoAt(payDay, 15, 0),
          amount: bp.partialDebtCollected,
          method: 'Tiền mặt',
          receivedBy: MOCK_STAFF.manager,
          note: 'Khách thanh toán bớt công nợ',
        })
      }

      const hasDebt = initialCash < preRefresh.totalAmount
      const dueDateIso = hasDebt && bp.dueOffsetDays !== undefined && customer.debtMode !== 'THEO_KY'
        ? `${shiftDateKey(today, bp.dueOffsetDays)}T00:00:00+07:00`
        : null

      order = {
        ...preRefresh,
        status: 'HOAN_THANH',
        payments,
        paymentConfirmedAt: completedAt,
        storePayout: preRefresh.storePayoutAmount > 0
          ? { confirmedAmount: preRefresh.storePayoutAmount, confirmedAt: completedAt, confirmedBy: seller }
          : null,
        debtDueDate: dueDateIso,
        debtDueDateChosen: dueDateIso !== null,
        invoice: { id: `inv-${id}`, number: invoiceNumber, issuedAt: completedAt },
        events: [
          ...order.events,
          { id: `${id}-ec`, type: 'HOAN_THANH', at: completedAt, actor: seller, description: `Xác nhận đơn hoàn thành, phát hành hóa đơn ${invoiceNumber}` },
        ],
      }
    }

    orders.push(
      refreshOrderAmounts(order, {
        group: customer.group,
        paymentTermDays: customer.paymentTermDays,
        debtPeriodDays: customer.debtPeriodDays,
      }),
    )
  }

  return orders
}
