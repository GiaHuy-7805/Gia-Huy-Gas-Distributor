import type { StatusCode } from '../../shared/ui'
import type { DateKey } from './utils/dates'

export type DashboardPeriod = 'day' | 'week' | 'month'

export interface DashboardMeta {
  simulated: boolean
  asOf: string
}

export interface TrendValue {
  amount: number
  previousAmount: number
  changePercent: number | null
}

export interface RevenueBucket {
  label: string
  amount: number
  previousAmount: number
}

export interface RevenueSeries {
  buckets: RevenueBucket[]
  comparisonLabel: string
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
  dueDate: DateKey
  amount: number
}

export interface BorrowedShellItem {
  customerId: string
  customerName: string
  shellCount: number
  since: DateKey
}

export interface RecentOrderItem {
  orderId: string
  code: string
  customerName: string
  createdAt: string
  status: Extract<StatusCode, 'NHAP' | 'HOAN_THANH' | 'HUY'>
  totalAmount: number
}

export interface DebtSummary {
  customerCount: number
  overdueCount: number
  totalAmount: number
}

export interface ManagementDashboard {
  meta: DashboardMeta
  todayRevenue: TrendValue
  todayOrders: { total: number; completed: number; draft: number; delivery: number; counter: number }
  stock: { fullCylinders: number; emptyShells: number; belowMinimumCount: number }
  debts: DebtSummary
  revenue: Partial<Record<DashboardPeriod, RevenueSeries>>
  lowStock: LowStockItem[]
  dueDebts: DueDebtItem[]
  borrowedShells: BorrowedShellItem[]
  recentOrders: RecentOrderItem[]
}
