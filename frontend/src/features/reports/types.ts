/**
 * Kiểu dữ liệu module Báo cáo (UC-20, UC-21, UC-23; BR-22, BR-23).
 * Backend CHƯA có API báo cáo: đây là hợp đồng dự kiến cho service/mock, cần đối chiếu lại với OpenAPI.
 * Mọi con số tiền do backend tính; frontend chỉ hiển thị.
 */
export type CustomerGroup = 'LE' | 'QUAN'
export type Granularity = 'DAY' | 'WEEK' | 'MONTH'

/** Khoảng ngày `yyyy-MM-dd`, gồm cả hai đầu, theo giờ Việt Nam. */
export interface DateRange {
  from: string
  to: string
}

export interface ReportFilter {
  range: DateRange
  granularity: Granularity
  /** `ALL` = mọi nhóm. Áp dụng cho Doanh thu và Công nợ. */
  group: CustomerGroup | 'ALL'
}

export interface Delta {
  amount: number
  /** `null` khi kỳ trước bằng 0 (không tính được phần trăm). Làm tròn 1 chữ số thập phân. */
  percent: number | null
}

/**
 * Doanh thu = tiền hàng (`goodsAmount`) của đơn HOAN_THANH, ghi nhận lúc hoàn thành đơn (BR-17).
 * KHÔNG gồm tiền vỏ và KHÔNG gồm đơn NHAP hay HUY. Ghi nhận kể cả phần khách ghi nợ; công nợ không phải doanh thu và tiền thu nợ
 * về sau không cộng thêm.
 *
 * OPEN QUESTION (chưa được chủ dự án chốt, giữ nguyên công thức): tiền bán vỏ có tính vào doanh thu không, và khoản cửa hàng trả
 * khách khi thu mua vỏ (`storePayoutAmount`) được tính thế nào trong báo cáo thu chi/doanh thu.
 *
 * Không còn chỉ số cọc vỏ thu/hoàn theo kỳ: đơn mới không tạo cọc, và dữ liệu cọc cũ chỉ để xem ở trang Vỏ bình, không có
 * nguồn theo ngày trong kho đơn chuẩn để tổng hợp.
 */
export interface RevenueTotals {
  revenue: number
  orderCount: number
  cancelledOrders: number
}

export interface RevenueBucket {
  key: string
  label: string
  from: string
  to: string
  revenue: number
  /** Cùng khoảng ngày nhưng lùi về trước đúng bằng độ dài kỳ đang chọn. */
  previousRevenue: number
  orderCount: number
}

export interface RevenueReport {
  range: DateRange
  previousRange: DateRange
  granularity: Granularity
  group: CustomerGroup | 'ALL'
  current: RevenueTotals
  previous: RevenueTotals
  revenueDelta: Delta
  orderDelta: Delta
  revenueByGroup: Record<CustomerGroup, number>
  buckets: RevenueBucket[]
  /** Đối soát dòng tiền mặt trong kỳ (tách biệt với doanh thu tiền hàng BR-17). */
  shellSalesAmount?: number
  storePayoutAmount?: number
  cashCollectedAmount?: number
  netCashFlow?: number
  generatedAt: string
  isDemo: boolean
}

export interface InventoryRow {
  productId: string
  name: string
  unit: string
  /** Sản phẩm có vỏ (gas) tách tồn bình đầy và vỏ rỗng (BR-01). */
  hasShell: boolean
  /** Bình đầy (sản phẩm có vỏ) hoặc số lượng tồn (hàng khác). */
  stockQty: number
  /** Vỏ rỗng; `null` với hàng khác. */
  emptyShellQty: number | null
  /** Mức tồn tối thiểu do ADMIN cấu hình (BR-22, BR-27). `null` nếu chưa cấu hình. */
  minStock: number | null
  belowMin: boolean
  /** Thiếu so với mức tối thiểu; `0` nếu không thiếu. Không phải số lượng nhập đề xuất. */
  shortfall: number
}

export interface InventoryReport {
  totalFullContainers: number
  totalEmptyShells: number
  otherItemCount: number
  belowMinCount: number
  rows: InventoryRow[]
  asOf: string
  isDemo: boolean
}

export interface DebtBucket {
  amount: number
  customerCount: number
}

export interface DebtCustomerRow {
  customerId: string
  code: string
  name: string
  group: CustomerGroup
  totalDebt: number
  overdueDebt: number
  /** Hạn thanh toán sớm nhất còn nợ, `yyyy-MM-dd`. */
  earliestDueDate: string | null
}

export interface DebtReport {
  group: CustomerGroup | 'ALL'
  totalDebt: number
  /** Đã quá hạn: hạn thanh toán trước hôm nay. */
  overdue: DebtBucket
  /** Hạn thanh toán đúng hôm nay. */
  dueToday: DebtBucket
  /** Hạn thanh toán sau hôm nay. */
  notDue: DebtBucket
  byGroup: Record<CustomerGroup, { total: number; overdue: number; customerCount: number }>
  topCustomers: DebtCustomerRow[]
  asOf: string
  isDemo: boolean
}

export interface ShipperOrderSummary {
  orderId: string
  orderCode: string
  customerName: string
  status: 'NHAP' | 'HOAN_THANH' | 'HUY'
  totalAmount: number
  paidAmount: number
  debtAmount: number
  storePayoutAmount: number
  shellsReturned: number
  shellsBorrowed: number
}

export interface ShipperSettlementRow {
  shipperId: string
  shipperName: string
  shipperPhone: string
  shipperStatus: 'DANG_LAM' | 'DA_NGHI'
  totalOrders: number
  completedOrders: number
  draftOrders: number
  totalAmount: number
  cashCollected: number
  storePayoutTotal: number
  netCashToSubmit: number
  debtCreated: number
  shellsDelivered12: number
  shellsDelivered45: number
  shellsReturned12: number
  shellsReturned45: number
  shellsBorrowed12: number
  shellsBorrowed45: number
  orders: readonly ShipperOrderSummary[]
}

export interface ShipperSettlementReport {
  date: string
  totalOrders: number
  pendingDrafts: number
  totalNetCashToSubmit: number
  totalDebtCreated: number
  totalShellsReturned12: number
  totalShellsReturned45: number
  shippers: readonly ShipperSettlementRow[]
  asOf: string
  isDemo: boolean
}

export type RefillUrgency = 'QUA_CHU_KY' | 'SAP_HET'

export interface RefillReminderItem {
  customerId: string
  code: string
  name: string
  phone: string
  address: string
  group: CustomerGroup
  lastProductId: string
  lastProductName: string
  lastQuantity: number
  lastOrderDate: string
  gasOrderCount: number
  estimatedCycleDays: number
  daysSinceLastOrder: number
  daysUntilDue: number
  urgency: RefillUrgency
}

export interface RefillReminderReport {
  totalCount: number
  overdueCount: number
  dueSoonCount: number
  items: readonly RefillReminderItem[]
  asOf: string
  isDemo: boolean
}

export interface ShipperPerformanceRow {
  rank: number
  shipperId: string
  shipperName: string
  shipperPhone: string
  shipperStatus: 'DANG_LAM' | 'DA_NGHI'
  completedOrders: number
  activeDays: number
  totalOrderAmount: number
  goodsRevenue: number
  cashCollected: number
  averageOrderAmount: number
  revenueSharePercent: number
  cylinders12: number
  cylinders45: number
  totalCylinders: number
  otherItemsQty: number
}

export interface ShipperPerformanceReport {
  from: string
  to: string
  totalOrderAmount: number
  totalGoodsRevenue: number
  totalCompletedOrders: number
  totalCylinders12: number
  totalCylinders45: number
  activeEmployeeCount: number
  topPerformerName: string | null
  topPerformerAmount: number
  employees: readonly ShipperPerformanceRow[]
  asOf: string
  isDemo: boolean
}
