export type CustomerGroup = 'LE' | 'QUAN'
export type Granularity = 'DAY' | 'WEEK' | 'MONTH'

export interface DateRange {
  from: string
  to: string
}

export interface ReportFilter {
  range: DateRange
  granularity: Granularity
  group: CustomerGroup | 'ALL'
}

export interface Delta {
  amount: number
  percent: number | null
}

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
  hasShell: boolean
  stockQty: number
  emptyShellQty: number | null
  minStock: number | null
  belowMin: boolean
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
  earliestDueDate: string | null
}

export interface DebtReport {
  group: CustomerGroup | 'ALL'
  totalDebt: number
  overdue: DebtBucket
  dueToday: DebtBucket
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
