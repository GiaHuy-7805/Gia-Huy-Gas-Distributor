import { getVietnamDateKey, shiftDateKey } from '../../../shared/utils/format'
import type { CatalogBrand, CatalogCategory, PriceEntry, StockSummary } from '../types'

/**
 * DỮ LIỆU DEMO — không phải danh mục thực của Gas Gia Huy.
 * Tên sản phẩm, thương hiệu, giá, tồn và mức tồn tối thiểu đều là giả định để minh họa BR-01, BR-02,
 * BR-22, BR-25. Mức tồn tối thiểu mặc định theo loại (BR-27) do ADMIN cấu hình trong thực tế.
 */

export const SEED_CATEGORIES: readonly CatalogCategory[] = [
  { id: 'cat-gas-lon', code: 'GAS_LON', name: 'Gas lớn' },
  { id: 'cat-gas-nho', code: 'GAS_NHO', name: 'Gas nhỏ' },
  { id: 'cat-gao', code: 'GAO', name: 'Gạo' },
  { id: 'cat-nuoc', code: 'NUOC', name: 'Nước' },
]

export const SEED_BRANDS: readonly CatalogBrand[] = [
  { id: 'br-sao-mai', name: 'Sao Mai' },
  { id: 'br-phu-my', name: 'Phú Mỹ' },
  { id: 'br-hong-ha', name: 'Hồng Hà' },
  { id: 'br-dong-thap', name: 'Đồng Tháp' },
  { id: 'br-la-vie', name: 'La Vie' },
]

export const SEED_DEFAULT_MIN_STOCK: Readonly<Record<string, number>> = {
  'cat-gas-lon': 10,
  'cat-gas-nho': 5,
  'cat-gao': 10,
  'cat-nuoc': 20,
}

export interface ProductRecord {
  id: string
  code: string
  name: string
  categoryId: string
  brandId: string
  description: string
  unit: string
  hasContainer: boolean
  status: 'DANG_KINH_DOANH' | 'NGUNG_KINH_DOANH'
  minStock: number | null
  priceHistory: PriceEntry[]
  stock: StockSummary
  hasTransactions: boolean
  createdAt: string
  updatedAt: string
}

export function buildSeedProducts(): ProductRecord[] {
  const today = getVietnamDateKey()
  const at = (days: number) => shiftDateKey(today, days)
  const created = `${at(-300)}T08:00:00+07:00`
  let priceSeq = 0
  const price = (validFrom: string, amount: number, note = ''): PriceEntry => ({
    id: `pr-${(priceSeq += 1)}`,
    price: amount,
    validFrom,
    createdAt: `${validFrom}T08:00:00+07:00`,
    createdBy: 'Chủ cửa hàng (demo)',
    note,
  })

  const base = { createdAt: created, updatedAt: created, status: 'DANG_KINH_DOANH' as const, minStock: null, hasTransactions: true }

  return [
    { ...base, id: 'p-gas12-sm', code: 'GAS12-SM', name: 'Gas Sao Mai 12kg', categoryId: 'cat-gas-lon', brandId: 'br-sao-mai', unit: 'bình', hasContainer: true, minStock: 10,
      description: 'Bình gas 12kg, bán kèm theo tình huống vỏ V1–V4.',
      priceHistory: [price(at(-200), 430_000), price(at(-60), 450_000, 'Điều chỉnh theo giá nhập'), price(at(20), 460_000, 'Giá mới theo thông báo nhà cung cấp')],
      stock: { full: 24, empty: 9 } },
    { ...base, id: 'p-gas12-pm', code: 'GAS12-PM', name: 'Gas Phú Mỹ 12kg', categoryId: 'cat-gas-lon', brandId: 'br-phu-my', unit: 'bình', hasContainer: true,
      description: '', priceHistory: [price(at(-90), 460_000)],
      // Dưới mức tối thiểu mặc định của Gas lớn (10) để minh họa BR-22.
      stock: { full: 8, empty: 3 } },
    { ...base, id: 'p-gas12-hh', code: 'GAS12-HH', name: 'Gas Hồng Hà 12kg', categoryId: 'cat-gas-lon', brandId: 'br-hong-ha', unit: 'bình', hasContainer: true, minStock: 6,
      description: '', priceHistory: [price(at(-120), 440_000)], stock: { full: 0, empty: 5 } },
    { ...base, id: 'p-gas6-sm', code: 'GAS6-SM', name: 'Gas Sao Mai 6kg', categoryId: 'cat-gas-nho', brandId: 'br-sao-mai', unit: 'bình', hasContainer: true, minStock: 3,
      description: '', priceHistory: [price(at(-150), 240_000)], stock: { full: 3, empty: 2 } },
    { ...base, id: 'p-gas6-pm', code: 'GAS6-PM', name: 'Gas Phú Mỹ 6kg', categoryId: 'cat-gas-nho', brandId: 'br-phu-my', unit: 'bình', hasContainer: true,
      description: '', priceHistory: [price(at(-100), 245_000)], stock: { full: 12, empty: 4 } },
    { ...base, id: 'p-gas6-hh', code: 'GAS6-HH', name: 'Gas Hồng Hà 6kg', categoryId: 'cat-gas-nho', brandId: 'br-hong-ha', unit: 'bình', hasContainer: true, status: 'NGUNG_KINH_DOANH',
      description: 'Ngừng nhập từ nhà cung cấp; còn lịch sử bán nên không xóa.', priceHistory: [price(at(-250), 235_000)], stock: { full: 0, empty: 1 } },
    { ...base, id: 'p-gao-st25', code: 'GAO-ST25-5', name: 'Gạo ST25 túi 5kg', categoryId: 'cat-gao', brandId: 'br-dong-thap', unit: 'túi', hasContainer: false, minStock: 15,
      description: 'Gạo chỉ trừ tồn kho, không có vỏ.', priceHistory: [price(at(-80), 135_000)], stock: { full: 40, empty: null } },
    { ...base, id: 'p-gao-st25-10', code: 'GAO-ST25-10', name: 'Gạo ST25 túi 10kg', categoryId: 'cat-gao', brandId: 'br-dong-thap', unit: 'túi', hasContainer: false,
      description: '', priceHistory: [price(at(-80), 265_000)], stock: { full: 18, empty: null } },
    { ...base, id: 'p-gao-jas', code: 'GAO-JAS-5', name: 'Gạo thơm Jasmine túi 5kg', categoryId: 'cat-gao', brandId: 'br-dong-thap', unit: 'túi', hasContainer: false,
      description: '', priceHistory: [price(at(-70), 98_000)], stock: { full: 22, empty: null } },
    { ...base, id: 'p-nuoc-5l', code: 'NUOC-5L', name: 'Nước tinh khiết chai 5L', categoryId: 'cat-nuoc', brandId: 'br-la-vie', unit: 'chai', hasContainer: false, minStock: 20,
      description: 'Nước đóng chai bán thường, không có vỏ thu hồi (giả định A1 trong Khảo sát).', priceHistory: [price(at(-60), 12_000)], stock: { full: 120, empty: null } },
    { ...base, id: 'p-nuoc-24', code: 'NUOC-24x500', name: 'Nước tinh khiết thùng 24 chai 500ml', categoryId: 'cat-nuoc', brandId: 'br-la-vie', unit: 'thùng', hasContainer: false,
      description: '', priceHistory: [price(at(-60), 85_000)], stock: { full: 60, empty: null } },
    // Ngừng kinh doanh và CHƯA có giao dịch: ADMIN xóa được.
    { ...base, id: 'p-nuoc-1l', code: 'NUOC-1L', name: 'Nước tinh khiết chai 1L', categoryId: 'cat-nuoc', brandId: 'br-la-vie', unit: 'chai', hasContainer: false, status: 'NGUNG_KINH_DOANH', hasTransactions: false,
      description: 'Nhập thử, chưa phát sinh giao dịch.', priceHistory: [price(at(-5), 6_000)], stock: { full: 0, empty: null } },
    // MANAGER tạo, chưa có giá: chờ ADMIN đặt giá.
    { ...base, id: 'p-gas45-pm', code: 'GAS45-PM', name: 'Gas Phú Mỹ 45kg', categoryId: 'cat-gas-lon', brandId: 'br-phu-my', unit: 'bình', hasContainer: true, hasTransactions: false,
      description: 'Mới tạo, chờ ADMIN đặt giá mặc định.', priceHistory: [], stock: { full: 0, empty: 0 } },
  ]
}
