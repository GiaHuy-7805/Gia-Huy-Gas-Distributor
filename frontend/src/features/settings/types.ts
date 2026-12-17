import type { Role } from '../auth/types'
import type { ShellBuybackCondition, ShellSize } from '../orders/types'

/**
 * Kiểu dữ liệu của module Cài đặt (WF-04, UC-26..29, BR-25..28).
 * CHƯA có API backend tương ứng (backend hiện chỉ có /api/auth/*): đây là hợp đồng dự kiến,
 * cần đối chiếu lại khi backend công bố endpoint thật. Mọi số tiền là VND số nguyên.
 */

export type SettingsTabId = 'store' | 'prices' | 'staff' | 'parameters' | 'catalogs'

/** Một dòng thay đổi (cũ → mới) dùng cho hộp thoại xác nhận; backend ghi nhật ký theo BR-27. */
export interface ChangeLine {
  label: string
  before: string
  after: string
}

// ---- Tab Cửa hàng (UC-29) ----
export type PaperSize = 'K80' | 'K58' | 'A5' | 'A4'

export interface StoreProfile {
  name: string
  address: string
  phone: string
  /** Rỗng = không có mã số thuế (BR-27: "nếu có"). */
  taxCode: string
  invoiceFooter: string
  paperSize: PaperSize
}

// ---- Tab Bảng giá (UC-28, BR-25) ----
export interface PriceVersion {
  id: string
  price: number
  /** Ngày bắt đầu áp dụng, `yyyy-MM-dd` theo giờ Việt Nam. */
  effectiveFrom: string
  createdBy: string
  /** Thời điểm tạo bản ghi giá (ISO). */
  createdAt: string
  note?: string
}

export interface ProductPriceRow {
  productId: string
  productName: string
  categoryName: string
  brandName: string
  hasContainer: boolean
  currentPrice: number
  currentEffectiveFrom: string
  /** Giá đã đặt nhưng chưa tới ngày áp dụng. */
  nextPrice: { price: number; effectiveFrom: string } | null
}

export interface SchedulePriceInput {
  price: number
  effectiveFrom: string
  note: string
}

export interface PriceHistory {
  productName: string
  versions: readonly PriceVersion[]
}

// ---- Tab Nhân viên (UC-26, BR-26) — chỉ đọc, quản lý đầy đủ ở trang Người dùng ----
export type StaffStatus = 'DANG_LAM' | 'DA_NGHI'

export interface StaffSummary {
  id: string
  fullName: string
  role: Role
  username: string
  status: StaffStatus
  /** `yyyy-MM-dd` */
  joinedOn: string
  /** Chỉ có khi `DA_NGHI`. */
  leftOn: string | null
}

// ---- Tab Thông số hệ thống (UC-27, BR-27) ----
export interface MinStockRule {
  categoryId: string
  categoryName: string
  minQuantity: number | null
}

/**
 * Bảng 8 ô giá vỏ (2 loại bình × 4 hạng mục), cùng hình dạng với `ShellPricing` của module Đơn hàng
 * nhưng cho phép `null` khi đang nhập dở. NHO = bình 12kg, LON = bình 45kg.
 */
export interface ShellPricingDraft {
  /** Giá vỏ bán cho khách, cộng sẵn vào đơn nháp. */
  salePrice: Record<ShellSize, number | null>
  /** Giá thu mua vỏ của khách theo tình trạng vỏ. */
  buyback: Record<ShellBuybackCondition, Record<ShellSize, number | null>>
}

/** Giá trị `null` chỉ tồn tại khi đang nhập dở; bản đã lưu luôn đầy đủ (kiểm tra trong validation). */
export interface SystemParameters {
  /** Thay cho "tiền cọc vỏ bình lớn/nhỏ" cũ (đơn mới không còn phát sinh cọc). */
  shellPricing: ShellPricingDraft
  defaultDebtLimit: number | null
  defaultDebtCycleDays: number | null
  debtReminderDays: number | null
  minStockByCategory: readonly MinStockRule[]
}

// ---- Tab Danh mục (BR-27) ----
export interface PaymentMethod {
  /** Dòng mới chưa lưu có id dạng `new-1`; backend cấp id thật khi lưu. */
  id: string
  name: string
  active: boolean
}

export type CustomerGroupCode = 'LE' | 'QUAN'

export interface CustomerGroup {
  code: CustomerGroupCode
  description: string
}

export interface EditableCatalogs {
  paymentMethods: readonly PaymentMethod[]
  customerGroups: readonly CustomerGroup[]
}

/** Phần chỉ đọc của tab Danh mục: do module khác quản lý (WF-05, WF-11). */
export interface ReadonlyCatalogs {
  productCategories: readonly string[]
  containerStatuses: readonly { code: 'CHUA_THU_HOI' | 'DA_THU_HOI'; name: string }[]
}

export interface CatalogsPayload {
  editable: EditableCatalogs
  readonly: ReadonlyCatalogs
}