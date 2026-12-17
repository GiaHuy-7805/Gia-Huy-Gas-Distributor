import type { StatusCode } from '../../shared/ui'
import type { DateKey } from './utils/dates'

/**
 * HỢP ĐỒNG DỮ LIỆU DASHBOARD (frontend). Backend CHƯA có API dashboard/order/report nên đây là đề xuất để
 * thống nhất sau, KHÔNG phải hợp đồng đã có: dữ liệu hiện chỉ đến từ mock adapter và được đánh dấu mô phỏng.
 * Mọi số tiền là VND nguyên (BR-21) và do nguồn dữ liệu tính; giao diện chỉ hiển thị, không tự cộng/suy ra.
 */

export type DashboardPeriod = 'day' | 'week' | 'month'
export type DashboardView = 'management' | 'staff' | 'shipper'

export interface DashboardMeta {
  /** `true`: số liệu mô phỏng (mock), không phải số liệu cửa hàng. */
  simulated: boolean
  /** Thời điểm số liệu được tính (ISO 8601, UTC). */
  asOf: string
}

export interface TrendValue {
  amount: number
  /** Giá trị kỳ so sánh. */
  previousAmount: number
  /** Phần trăm chênh lệch so với kỳ so sánh; `null` khi kỳ so sánh bằng 0 (không chia được). */
  changePercent: number | null
}

export interface RevenueBucket {
  label: string
  /** Doanh thu kỳ này (chỉ đơn HOAN_THANH, KHÔNG gồm tiền cọc vỏ; BR-17, BR-05b). */
  amount: number
  /** Doanh thu cùng vị trí ở kỳ trước. */
  previousAmount: number
}

export interface RevenueSeries {
  buckets: RevenueBucket[]
  /** Mô tả kỳ so sánh, ví dụ `cùng thứ tuần trước`. */
  comparisonLabel: string
  /** Kỳ mới nhất so với kỳ trước (BR-23: số tiền và phần trăm). */
  latest: TrendValue
}

export interface LowStockItem {
  productId: string
  name: string
  stock: number
  minimum: number
}

export interface DueDebtItem {
  customerId: string
  customerName: string
  /** Hạn thanh toán (`yyyy-MM-dd`, giờ Việt Nam). */
  dueDate: DateKey
  amount: number
}

export interface BorrowedShellItem {
  customerId: string
  customerName: string
  shellCount: number
  /** Ngày bắt đầu mượn (`yyyy-MM-dd`). */
  since: DateKey
}

export interface RecentOrderItem {
  orderId: string
  code: string
  customerName: string
  createdAt: string
  status: Extract<StatusCode, 'MOI' | 'HOAN_THANH' | 'HUY'>
  /** Tổng tiền trên hóa đơn (gồm cọc vỏ nếu có), KHÔNG phải doanh thu. */
  totalAmount: number
}

export interface TodayCustomerItem {
  customerId: string
  customerName: string
  group: Extract<StatusCode, 'LE' | 'QUAN'>
  orderCount: number
  lastOrderAt: string
}

export interface DebtSummary {
  customerCount: number
  overdueCount: number
  totalAmount: number
}

export interface ManagementDashboard {
  view: 'management'
  meta: DashboardMeta
  /** Doanh thu hôm nay so với hôm qua CÙNG GIỜ (không so nửa ngày với cả ngày). */
  todayRevenue: TrendValue
  todayOrders: { total: number; delivery: number; counter: number }
  stock: { fullCylinders: number; emptyShells: number; belowMinimumCount: number }
  debts: DebtSummary
  /** Chỉ có các kỳ mà nguồn dữ liệu cung cấp; bộ lọc chỉ bật kỳ có số liệu. */
  revenue: Partial<Record<DashboardPeriod, RevenueSeries>>
  lowStock: LowStockItem[]
  dueDebts: DueDebtItem[]
  borrowedShells: BorrowedShellItem[]
  recentOrders: RecentOrderItem[]
}

/** STAFF: thao tác nhanh, KHÔNG có doanh thu/biểu đồ/báo cáo quản lý. */
export interface StaffDashboard {
  view: 'staff'
  meta: DashboardMeta
  todayOrderCount: number
  todayCustomers: TodayCustomerItem[]
  debts: DebtSummary
  borrowedShellTotal: number
  dueDebts: DueDebtItem[]
  borrowedShells: BorrowedShellItem[]
  recentOrders: RecentOrderItem[]
}

export interface ShipperOrderItem {
  orderId: string
  code: string
  customerName: string
  createdAt: string
  status: Extract<StatusCode, 'MOI' | 'HOAN_THANH' | 'HUY'>
  /** Tiền shipper đã thu trên đơn này (gồm cọc vỏ nếu có). */
  collectedAmount: number
  shellsReturned: number
}

/** SHIPPER: CHỈ dữ liệu của chính người dùng (UC-25, BR-16). */
export interface ShipperDashboard {
  view: 'shipper'
  meta: DashboardMeta
  deliveredCount: number
  /** Tổng tiền mặt đã thu trên các đơn đã giao (gồm cọc vỏ nếu có): KHÔNG phải doanh thu. */
  collectedAmount: number
  shellsReturned: number
  orders: ShipperOrderItem[]
}

export type DashboardData = ManagementDashboard | StaffDashboard | ShipperDashboard

export interface DashboardRequest {
  view: DashboardView
}
