import type { InventoryItem } from '../inventory/types'
import { needsRestock } from '../inventory/utils/inventory'
import type { OrderDetail } from '../orders/types'
import { borrowedShellsOf, completedOrdersOf, debtRecordsOf, type CompletedOrder } from '../reports/readModel/orderReadModel'
import type {
  BorrowedShellItem, DashboardMeta, DashboardPeriod, DebtSummary, DueDebtItem, LowStockItem, ManagementDashboard,
  RecentOrderItem, RevenueSeries, TrendValue,
} from './types'
import {
  addDays, addMonths, daysInMonth, diffDays, formatMonthLabel, formatShortDate, minuteOfDay, startOfMonth,
  startOfWeek, toDateKey, weekdayLabel, type DateKey,
} from './utils/dates'

/**
 * Dựng số liệu Dashboard quản lý từ NGUỒN CHUẨN: danh sách đơn của kho đơn (`getOrderStore().orders`) và tồn của kho
 * (`getStockItems()`), qua read-model dùng chung với Báo cáo (`reports/readModel`). Không có dữ liệu mô phỏng riêng nào:
 * đơn hoàn thành, hủy, xác nhận tiền, thu nợ ở màn Đơn hàng đổi thì Dashboard đổi theo.
 *
 * Là hàm thuần nhận `now`, nên kết quả xác định và kiểm thử được.
 */
export interface DashboardSource {
  now: Date
  orders: readonly OrderDetail[]
  stock: readonly InventoryItem[]
}

/** Số ngày báo trước khi đến hạn (BR-27: cấu hình trong Cài đặt). */
const DUE_SOON_DAYS = 2
const RECENT_LIMIT = 5

// ---------------------------------------------------------------- Doanh thu

/**
 * Doanh thu trong [start, end] (theo ngày giờ Việt Nam) = tổng doanh thu của đơn HOAN_THANH theo ngày hoàn thành.
 * Định nghĩa "doanh thu của một đơn" nằm ở `revenueOf` (read-model): tiền hàng, không gồm tiền vỏ, không phụ thuộc số đã thu.
 * Đơn nháp và đơn hủy không bao giờ vào đây vì `completedOrdersOf` chỉ trả đơn HOAN_THANH.
 * `capEndMinute`: chỉ lấy tới phút này của ngày cuối (so sánh "cùng giờ" với hôm nay chưa kết thúc).
 */
export function revenueOfRange(completed: readonly CompletedOrder[], start: DateKey, end: DateKey, capEndMinute?: number): number {
  let total = 0
  for (const entry of completed) {
    if (entry.day < start || entry.day > end) continue
    if (capEndMinute !== undefined && entry.day === end && minuteOfDay(entry.completedAt) > capEndMinute) continue
    total += entry.revenue
  }
  return total
}

export function makeTrend(amount: number, previousAmount: number): TrendValue {
  const changePercent = previousAmount === 0 ? null : Math.round(((amount - previousAmount) / previousAmount) * 1000) / 10
  return { amount, previousAmount, changePercent }
}

interface BucketRange {
  label: string
  start: DateKey
  end: DateKey
  previousStart: DateKey
  previousEnd: DateKey
  /** Kỳ hiện tại (chưa kết thúc): kỳ trước phải so cùng số ngày và cùng giờ. */
  current: boolean
  capPrevious: boolean
}

export function buildBuckets(period: DashboardPeriod, today: DateKey): BucketRange[] {
  const buckets: BucketRange[] = []
  if (period === 'day') {
    for (let back = 6; back >= 0; back--) {
      const day = addDays(today, -back)
      buckets.push({ label: back === 0 ? 'Hôm nay' : weekdayLabel(day), start: day, end: day, previousStart: addDays(day, -7), previousEnd: addDays(day, -7), current: back === 0, capPrevious: back === 0 })
    }
  } else if (period === 'week') {
    const currentStart = startOfWeek(today)
    for (let back = 5; back >= 0; back--) {
      const start = addDays(currentStart, -7 * back)
      const current = back === 0
      const end = current ? today : addDays(start, 6)
      const previousStart = addDays(start, -7)
      buckets.push({ label: current ? 'Tuần này' : formatShortDate(start), start, end, previousStart, previousEnd: addDays(previousStart, diffDays(end, start)), current, capPrevious: current })
    }
  } else {
    const currentStart = startOfMonth(today)
    for (let back = 5; back >= 0; back--) {
      const start = addMonths(currentStart, -back)
      const current = back === 0
      const end = current ? today : addDays(addMonths(start, 1), -1)
      const previousStart = addMonths(start, -1)
      const length = diffDays(end, start) + 1
      const previousLength = current ? Math.min(length, daysInMonth(previousStart)) : daysInMonth(previousStart)
      buckets.push({ label: current ? 'Tháng này' : formatMonthLabel(start), start, end, previousStart, previousEnd: addDays(previousStart, previousLength - 1), current, capPrevious: current && previousLength === length })
    }
  }
  return buckets
}

const COMPARISON_LABELS: Record<DashboardPeriod, string> = {
  day: 'cùng thứ tuần trước',
  week: 'tuần trước (cùng số ngày)',
  month: 'tháng trước (cùng số ngày)',
}

export function buildRevenueSeries(completed: readonly CompletedOrder[], period: DashboardPeriod, now: Date): RevenueSeries {
  const today = toDateKey(now)
  const nowMinute = minuteOfDay(now)
  const buckets = buildBuckets(period, today).map((range) => ({
    label: range.label,
    amount: revenueOfRange(completed, range.start, range.end),
    previousAmount: revenueOfRange(completed, range.previousStart, range.previousEnd, range.capPrevious ? nowMinute : undefined),
  }))
  const last = buckets[buckets.length - 1]
  return { buckets, comparisonLabel: COMPARISON_LABELS[period], latest: makeTrend(last?.amount ?? 0, last?.previousAmount ?? 0) }
}

// ---------------------------------------------------------------- Các khối còn lại

function meta(now: Date): DashboardMeta {
  return { simulated: true, asOf: now.toISOString() }
}

function recentOrders(orders: readonly OrderDetail[]): RecentOrderItem[] {
  return [...orders]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, RECENT_LIMIT)
    .map((order) => ({
      orderId: order.id,
      code: order.code,
      customerName: order.customer.name,
      createdAt: order.createdAt,
      status: order.status,
      totalAmount: order.totalAmount,
    }))
}

/**
 * Nợ đã quá hạn hoặc sắp đến hạn (trong `DUE_SOON_DAYS` ngày), gộp theo (khách, hạn). Khoản không xác định được hạn không có
 * trong danh sách này nhưng vẫn nằm trong tổng nợ ở Báo cáo. `customerCount`/`overdueCount` đếm theo KHÁCH.
 */
function dueDebts(orders: readonly OrderDetail[], today: DateKey): { items: DueDebtItem[]; summary: DebtSummary } {
  const grouped = new Map<string, DueDebtItem>()
  for (const record of debtRecordsOf(orders)) {
    if (record.dueDate === null || diffDays(record.dueDate, today) > DUE_SOON_DAYS) continue
    const key = `${record.customerId}|${record.dueDate}`
    const existing = grouped.get(key)
    grouped.set(key, {
      customerId: record.customerId,
      customerName: record.customerName,
      dueDate: record.dueDate,
      amount: (existing?.amount ?? 0) + record.amount,
    })
  }
  const items = [...grouped.values()].sort((a, b) => a.dueDate.localeCompare(b.dueDate) || a.customerName.localeCompare(b.customerName, 'vi'))
  return {
    items,
    summary: {
      customerCount: new Set(items.map((item) => item.customerId)).size,
      overdueCount: new Set(items.filter((item) => item.dueDate < today).map((item) => item.customerId)).size,
      totalAmount: items.reduce((sum, item) => sum + item.amount, 0),
    },
  }
}

function borrowedShells(orders: readonly OrderDetail[]): BorrowedShellItem[] {
  return borrowedShellsOf(orders)
    .sort((a, b) => a.since.localeCompare(b.since) || a.customerName.localeCompare(b.customerName, 'vi'))
    .map((item) => ({ customerId: item.customerId, customerName: item.customerName, shellCount: item.shellCount, since: item.since }))
}

function lowStock(stock: readonly InventoryItem[]): LowStockItem[] {
  return stock
    .filter(needsRestock)
    .map((item) => ({ productId: item.productId, name: item.name, stock: item.fullQuantity, minimum: item.minStock }))
}

export function buildManagementDashboard(source: DashboardSource): ManagementDashboard {
  const { now, orders, stock } = source
  const today = toDateKey(now)
  const nowMinute = minuteOfDay(now)
  const completed = completedOrdersOf(orders)
  // Đơn tạo hôm nay, không tính đơn hủy. Đơn nháp được đếm là "nháp", chỉ đơn hoàn thành mới là "hoàn thành".
  const todays = orders.filter((order) => order.status !== 'HUY' && toDateKey(order.createdAt) === today)
  const debts = dueDebts(orders, today)
  const low = lowStock(stock)
  return {
    meta: meta(now),
    // So với hôm qua CÙNG GIỜ để buổi sáng không bị hiện "giảm" chỉ vì mới bán nửa ngày.
    todayRevenue: makeTrend(revenueOfRange(completed, today, today), revenueOfRange(completed, addDays(today, -1), addDays(today, -1), nowMinute)),
    todayOrders: {
      total: todays.length,
      completed: todays.filter((order) => order.status === 'HOAN_THANH').length,
      draft: todays.filter((order) => order.status === 'NHAP').length,
      delivery: todays.filter((order) => order.fulfillment === 'GIAO_TAN_NOI').length,
      counter: todays.filter((order) => order.fulfillment === 'TAI_CUA_HANG').length,
    },
    stock: {
      fullCylinders: stock.filter((item) => item.hasShell).reduce((sum, item) => sum + item.fullQuantity, 0),
      emptyShells: stock.reduce((sum, item) => sum + (item.emptyShells ?? 0), 0),
      belowMinimumCount: low.length,
    },
    debts: debts.summary,
    revenue: orders.length === 0
      ? {}
      : { day: buildRevenueSeries(completed, 'day', now), week: buildRevenueSeries(completed, 'week', now), month: buildRevenueSeries(completed, 'month', now) },
    lowStock: low,
    dueDebts: debts.items,
    borrowedShells: borrowedShells(orders),
    recentOrders: recentOrders(orders),
  }
}
