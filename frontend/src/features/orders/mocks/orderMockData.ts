import { getVietnamDateKey, shiftDateKey } from '../../../shared/utils/format'
import { DEFAULT_SHELL_PRICING } from '../lib/shellPricing'
import type { Customer, DeliveryPerson, OrderConfig, Product } from '../types'

/**
 * DỮ LIỆU DEMO, KHÔNG PHẢI số liệu thật của Gas Gia Huy. Đây là NGUỒN DUY NHẤT cho khách hàng, sản phẩm,
 * người giao (DeliveryPerson) và cấu hình giá vỏ của mock đơn hàng: màn Tạo đơn và Danh sách/Chi tiết đơn cùng đọc từ đây
 * (qua `orderStore.ts`). Mức giá vỏ thật do admin cấu hình ở Cài đặt.
 *
 * Quy ước bình gas: 12kg là bình NHỎ (GAS_NHO), 45kg là bình LỚN (GAS_LON).
 */

export function buildSeedConfig(): OrderConfig {
  // Chỉ còn bảng giá vỏ 8 ô (chỉnh ở Cài đặt). Không còn danh mục hình thức thanh toán hay mức cọc vỏ cho đơn mới.
  return { shellPricing: structuredClone(DEFAULT_SHELL_PRICING) }
}

export function buildSeedProducts(): Product[] {
  return [
    { id: 'p-gas12-hp', code: 'GAS12-HP', name: 'Gas Hòa Phát 12kg', brand: 'Hòa Phát', category: 'GAS_NHO', unit: 'bình', defaultPrice: 435_000, hasContainer: true, stockFull: 24, stockEmpty: 9 },
    { id: 'p-gas12-sp', code: 'GAS12-SP', name: 'Gas Sài Gòn Petro 12kg', brand: 'Sài Gòn Petro', category: 'GAS_NHO', unit: 'bình', defaultPrice: 440_000, hasContainer: true, stockFull: 8, stockEmpty: 3 },
    // Hết bình đầy: giao diện bán hàng ẩn khỏi kết quả tìm kiếm.
    { id: 'p-gas12-hh', code: 'GAS12-HH', name: 'Gas Hồng Hà 12kg', brand: 'Hồng Hà', category: 'GAS_NHO', unit: 'bình', defaultPrice: 440_000, hasContainer: true, stockFull: 0, stockEmpty: 5 },
    // Tồn ít để thử chặn vượt tồn.
    { id: 'p-gas45-hp', code: 'GAS45-HP', name: 'Gas Hòa Phát 45kg', brand: 'Hòa Phát', category: 'GAS_LON', unit: 'bình', defaultPrice: 1_650_000, hasContainer: true, stockFull: 3, stockEmpty: 2 },
    { id: 'p-gao-st25', code: 'GAO-ST25-5', name: 'Gạo ST25 túi 5kg', brand: 'Đồng Tháp', category: 'GAO', unit: 'túi', defaultPrice: 120_000, hasContainer: false, stockFull: 40, stockEmpty: null },
    { id: 'p-nuoc-20l', code: 'NUOC-20L', name: 'Nước tinh khiết bình 20L', brand: 'La Vie', category: 'NUOC', unit: 'bình', defaultPrice: 35_000, hasContainer: false, stockFull: 60, stockEmpty: null },
  ]
}

const STREET = (n: string) => `${n}, thị trấn Ea Drăng, Đắk Lắk`

export function buildSeedCustomers(): Customer[] {
  const today = getVietnamDateKey()
  const le = (id: string, code: string, name: string, phone: string, address: string, extra: Partial<Customer> = {}): Customer => ({
    id, code, name, phone, address: STREET(address), group: 'LE', isNew: false,
    allowCredit: true, creditLimit: 1_000_000, currentDebt: 0, borrowedContainers: 0, depositHeld: 0, debtPeriodDays: 30, negotiatedPrices: [], ...extra,
  })
  const quan = (id: string, code: string, name: string, phone: string, address: string, extra: Partial<Customer> = {}): Customer => ({
    id, code, name, phone, address: STREET(address), group: 'QUAN', isNew: false,
    allowCredit: true, creditLimit: 10_000_000, currentDebt: 0, borrowedContainers: 0, depositHeld: 0, paymentTermDays: 15, negotiatedPrices: [], ...extra,
  })
  const price = (productId: string, value: number, note?: string) => ({ productId, price: value, validFrom: shiftDateKey(today, -90), validTo: null, note })
  return [
    le('c-le-hoa', 'KH0001', 'Nguyễn Thị Hoa', '0905 112 233', '12 Hùng Vương', { currentDebt: 300_000 }),
    le('c-le-mai', 'KH0002', 'Lê Thị Mai', '0912 334 455', '45 Lê Lợi', { debtPeriodDays: 15 }),
    le('c-le-nam', 'KH0003', 'Trần Văn Nam', '0987 001 122', '8 Nguyễn Trãi', { isNew: true, allowCredit: false, creditLimit: 0, debtPeriodDays: undefined }),
    le('c-le-thu', 'KH0004', 'Lê Thị Thu', '0934 556 677', '7 Nguyễn Huệ'),
    le('c-le-hai', 'KH0005', 'Phạm Quang Hải', '0357 889 900', '88 Trần Phú'),
    le('c-le-my', 'KH0006', 'Đinh Thị Mỹ', '0393 120 450', '31 Quang Trung'),
    le('c-le-tai', 'KH0007', 'Ngô Văn Tài', '0369 778 120', '64 Lý Thường Kiệt'),
    le('c-le-le', 'KH0008', 'Bùi Thị Lệ', '0377 210 880', '18 Nguyễn Du'),
    quan('c-quan-sau', 'KH0101', 'Quán Cơm Bà Sáu', '0903 778 899', '101 Hùng Vương', {
      currentDebt: 6_500_000, borrowedContainers: 3,
      negotiatedPrices: [price('p-gas12-hp', 405_000, 'Mua trên 10 bình/tháng'), { productId: 'p-gas45-hp', price: 1_500_000, validFrom: shiftDateKey(today, -120), validTo: shiftDateKey(today, -10) }],
    }),
    // Sát hạn mức nợ.
    quan('c-quan-hoabinh', 'KH0102', 'Quán Phở Hòa Bình', '0976 221 100', '23 Lê Duẩn', {
      creditLimit: 5_000_000, currentDebt: 4_700_000, borrowedContainers: 2, paymentTermDays: 7, negotiatedPrices: [price('p-gas12-hp', 410_000)],
    }),
    quan('c-quan-moi', 'KH0103', 'Quán Bún Chả Phố Cũ', '0902 000 103', '21 Hai Bà Trưng', { isNew: true, creditLimit: 2_000_000, paymentTermDays: 7 }),
    quan('c-quan-lau79', 'KH0104', 'Quán Lẩu Nướng 79', '0968 445 566', '79 Nguyễn Tất Thành', {
      paymentTermDays: 30, negotiatedPrices: [price('p-gas12-hp', 400_000), price('p-gas45-hp', 1_550_000)],
    }),
    quan('c-quan-coba', 'KH0105', 'Bún Bò Cô Ba', '0945 667 788', '5 Phan Chu Trinh', { paymentTermDays: 10, negotiatedPrices: [price('p-gas12-hp', 415_000)] }),
  ]
}

/**
 * Danh sách người giao ban đầu: chỉ là tên (và trạng thái), KHÔNG có tài khoản, mật khẩu, vai trò hay quyền.
 * Giữ mã `u-ship-*` để khớp tên người giao đã lưu trên các đơn mẫu. Người ngừng hoạt động không xuất hiện trong
 * danh sách chọn để gán, nhưng vẫn hiện trong lịch sử đơn (BR-26).
 */
export function buildSeedDeliveryPeople(): DeliveryPerson[] {
  return [
    { id: 'u-ship-tai', fullName: 'Phạm Văn Tài', status: 'DANG_LAM' },
    { id: 'u-ship-khoa', fullName: 'Võ Minh Khoa', status: 'DANG_LAM' },
    { id: 'u-ship-loc', fullName: 'Đặng Hữu Lộc', status: 'DA_NGHI' },
  ]
}
