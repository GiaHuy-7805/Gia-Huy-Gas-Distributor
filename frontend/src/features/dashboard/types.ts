import type { StatusCode } from '../../shared/ui'
import type { DateKey } from './utils/dates'

/**
 * HỢP ĐỒNG DỮ LIỆU DASHBOARD (frontend). Backend CHƯA có API dashboard/order/report nên đây là đề xuất để
 * thống nhất sau, KHÔNG phải hợp đồng đã có: dữ liệu hiện chỉ đến từ mock adapter và được đánh dấu mô phỏng.
 * Mọi số tiền là VND nguyên (BR-21) và do nguồn dữ liệu tính; giao diện chỉ hiển thị, không tự cộng/suy ra.
 *
 * Chỉ có MỘT dashboard (quản lý) dùng chung cho ADMIN và MANAGER. Không còn bản riêng theo vai trò: người giao hàng
 * không có tài khoản nên không có dashboard của người giao.
 */

export type DashboardPeriod = 'day' | 'week' | 'month'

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
  /** Doanh thu kỳ này (tiền hàng của đơn HOAN_THANH, không gồm tiền vỏ; BR-17). */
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
  /** Tổng nợ của khách có cùng hạn này (VND). */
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
  status: Extract<StatusCode, 'NHAP' | 'HOAN_THANH' | 'HUY'>
  /** Tổng khách phải trả trên đơn (gồm tiền vỏ nếu có), KHÔNG phải doanh thu. */
  totalAmount: number
}

export interface DebtSummary {
  /** Số khách có nợ đã quá hạn hoặc sắp đến hạn. */
  customerCount: number
  /** Số khách trong đó đã quá hạn. */
  overdueCount: number
  totalAmount: number
}

export interface ManagementDashboard {
  meta: DashboardMeta
  /** Doanh thu hôm nay so với hôm qua CÙNG GIỜ (không so nửa ngày với cả ngày). */
  todayRevenue: TrendValue
  /**
   * Đơn tạo hôm nay, không gồm đơn hủy. `total` = `completed` + `draft`; chỉ `completed` là đơn hoàn thành.
   * `delivery` + `counter` = `total` (giao tận nơi / tại cửa hàng).
   */
  todayOrders: { total: number; completed: number; draft: number; delivery: number; counter: number }
  stock: { fullCylinders: number; emptyShells: number; belowMinimumCount: number }
  debts: DebtSummary
  /** Chỉ có các kỳ mà nguồn dữ liệu cung cấp; bộ lọc chỉ bật kỳ có số liệu. */
  revenue: Partial<Record<DashboardPeriod, RevenueSeries>>
  lowStock: LowStockItem[]
  dueDebts: DueDebtItem[]
  borrowedShells: BorrowedShellItem[]
  recentOrders: RecentOrderItem[]
}
