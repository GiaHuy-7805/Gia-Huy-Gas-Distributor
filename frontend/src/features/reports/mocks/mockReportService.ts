import { SEED_SAMPLE_DATA } from '../../../shared/config/seedData'
import { addDaysIso, todayIsoDate } from '../../../shared/utils/date'
import { inventoryItemOf } from '../../inventory/stockItems'
import { getOrderStore } from '../../orders/mocks/orderStore'
import type { OrderDetail } from '../../orders/types'
import { buildBuckets, previousRange, rangeLengthDays } from '../dateRange'
import { cancelledDayOf, completedOrdersOf, debtRecordsOf } from '../readModel/orderReadModel'
import type { ReportService } from '../services/reportService'
import type {
  CustomerGroup,
  DateRange,
  DebtBucket,
  DebtCustomerRow,
  DebtReport,
  Delta,
  InventoryReport,
  InventoryRow,
  RevenueReport,
  RevenueTotals,
} from '../types'

/**
 * MOCK ADAPTER báo cáo (CHỈ khi `VITE_USE_MOCK=true`), đóng vai backend: tự tổng hợp và tính chênh lệch để giao diện chỉ hiển thị.
 *
 * KHÔNG có dữ liệu riêng và KHÔNG sinh số ngẫu nhiên: mọi con số được dẫn xuất từ kho đơn chuẩn (`getOrderStore()`) qua read-model
 * dùng chung với Dashboard (`reports/readModel/orderReadModel.ts`). Đơn hoàn thành, hủy, xác nhận tiền, thu nợ ở màn Đơn hàng
 * đổi thì báo cáo đổi theo ở lần tải kế tiếp. Dữ liệu nằm trong bộ nhớ, tải lại trang là về dữ liệu mẫu (vẫn gắn nhãn DEMO).
 */
const LATENCY_MS = 300
const delay = <T>(compute: () => T): Promise<T> => new Promise((resolve) => setTimeout(() => resolve(compute()), LATENCY_MS))

const groupsOf = (group: CustomerGroup | 'ALL'): readonly ('LE' | 'QUAN' | 'VANG_LAI')[] =>
  group === 'ALL' ? ['LE', 'QUAN', 'VANG_LAI'] : [group]
const inRange = (day: string, range: DateRange) => day >= range.from && day <= range.to

/**
 * Tổng của một khoảng ngày. Doanh thu / số đơn: đơn HOAN_THANH theo ngày hoàn thành (`revenueOf` ở read-model: tiền hàng, không gồm
 * tiền vỏ, không trừ công nợ). Số đơn hủy: đơn HUY theo ngày hủy. Đơn nháp không vào chỉ số nào.
 */
function totals(orders: readonly OrderDetail[], range: DateRange, groups: readonly ('LE' | 'QUAN' | 'VANG_LAI')[]): RevenueTotals {
  const result: RevenueTotals = { revenue: 0, orderCount: 0, cancelledOrders: 0 }
  for (const entry of completedOrdersOf(orders)) {
    if (!groups.includes(entry.order.customer.group) || !inRange(entry.day, range)) continue
    result.revenue += entry.revenue
    result.orderCount += 1
  }
  for (const order of orders) {
    const day = cancelledDayOf(order)
    if (day && groups.includes(order.customer.group) && inRange(day, range)) result.cancelledOrders += 1
  }
  return result
}

function makeDelta(current: number, previous: number): Delta {
  return { amount: current - previous, percent: previous === 0 ? null : Math.round(((current - previous) / previous) * 1000) / 10 }
}

export function buildRevenueReport(orders: readonly OrderDetail[], filter: Parameters<ReportService['revenue']>[0], now: Date = new Date()): RevenueReport {
  const groups = groupsOf(filter.group)
  const prev = previousRange(filter.range)
  const shift = rangeLengthDays(filter.range)
  const current = totals(orders, filter.range, groups)
  const previous = totals(orders, prev, groups)
  return {
    range: filter.range,
    previousRange: prev,
    granularity: filter.granularity,
    group: filter.group,
    current,
    previous,
    revenueDelta: makeDelta(current.revenue, previous.revenue),
    orderDelta: makeDelta(current.orderCount, previous.orderCount),
    revenueByGroup: {
      LE: groups.includes('LE') ? totals(orders, filter.range, ['LE']).revenue : 0,
      QUAN: groups.includes('QUAN') ? totals(orders, filter.range, ['QUAN']).revenue : 0,
    },
    buckets: buildBuckets(filter.range, filter.granularity).map((bucket) => {
      const now = totals(orders, bucket, groups)
      return {
        ...bucket,
        revenue: now.revenue,
        previousRevenue: totals(orders, { from: addDaysIso(bucket.from, -shift), to: addDaysIso(bucket.to, -shift) }, groups).revenue,
        orderCount: now.orderCount,
      }
    }),
    generatedAt: now.toISOString(),
    isDemo: SEED_SAMPLE_DATA,
  }
}

export function buildInventoryReport(now: Date = new Date()): InventoryReport {
  const rows: InventoryRow[] = getOrderStore().products.map(inventoryItemOf).map((item) => ({
    productId: item.productId,
    name: `${item.name} · ${item.brand}`,
    unit: item.unit,
    hasShell: item.hasShell,
    stockQty: item.fullQuantity,
    emptyShellQty: item.emptyShells,
    minStock: item.minStock,
    belowMin: item.fullQuantity < item.minStock,
    shortfall: Math.max(0, item.minStock - item.fullQuantity),
  }))
  return {
    totalFullContainers: rows.filter((row) => row.hasShell).reduce((sum, row) => sum + row.stockQty, 0),
    totalEmptyShells: rows.reduce((sum, row) => sum + (row.emptyShellQty ?? 0), 0),
    otherItemCount: rows.filter((row) => !row.hasShell).length,
    belowMinCount: rows.filter((row) => row.belowMin).length,
    rows,
    asOf: now.toISOString(),
    isDemo: SEED_SAMPLE_DATA,
  }
}

/**
 * Công nợ tiền còn mở theo khách, dẫn xuất từ `debtAmount` của từng đơn nên tổng luôn bằng tổng nợ trên các đơn chưa hủy.
 * Khoản không xác định được hạn thanh toán (`dueDate` null) được xếp vào "chưa đến hạn": không có hạn thì không thể quá hạn,
 * và vẫn nằm trong tổng nợ. Cách xác định hạn của khách lẻ xem OPEN QUESTION ở `dueDateOf` (read-model).
 */
export function buildDebtReport(orders: readonly OrderDetail[], group: CustomerGroup | 'ALL', now: Date = new Date()): DebtReport {
  const today = todayIsoDate(now)
  const customers = getOrderStore().customers
  const bucket = (): { amount: number; ids: Set<string> } => ({ amount: 0, ids: new Set() })
  const overdue = bucket()
  const dueToday = bucket()
  const notDue = bucket()
  const byGroup: DebtReport['byGroup'] = { LE: { total: 0, overdue: 0, customerCount: 0 }, QUAN: { total: 0, overdue: 0, customerCount: 0 } }
  const perCustomer = new Map<string, DebtCustomerRow>()

  for (const record of debtRecordsOf(orders)) {
    if (record.group === 'VANG_LAI') continue
    if (group !== 'ALL' && record.group !== group) continue
    const recordGroup: CustomerGroup = record.group
    const isLate = record.dueDate !== null && record.dueDate < today
    const target = isLate ? overdue : record.dueDate === today ? dueToday : notDue
    target.amount += record.amount
    target.ids.add(record.customerId)
    const existing = perCustomer.get(record.customerId)
    const earliest = [existing?.earliestDueDate ?? null, record.dueDate].filter((value): value is string => value !== null).sort()[0] ?? null
    perCustomer.set(record.customerId, {
      customerId: record.customerId,
      code: customers.find((customer) => customer.id === record.customerId)?.code ?? '',
      name: record.customerName,
      group: recordGroup,
      totalDebt: (existing?.totalDebt ?? 0) + record.amount,
      overdueDebt: (existing?.overdueDebt ?? 0) + (isLate ? record.amount : 0),
      earliestDueDate: earliest,
    })
    byGroup[recordGroup].total += record.amount
    if (isLate) byGroup[recordGroup].overdue += record.amount
  }
  for (const row of perCustomer.values()) byGroup[row.group].customerCount += 1

  const toBucket = (value: { amount: number; ids: Set<string> }): DebtBucket => ({ amount: value.amount, customerCount: value.ids.size })
  return {
    group,
    totalDebt: overdue.amount + dueToday.amount + notDue.amount,
    overdue: toBucket(overdue),
    dueToday: toBucket(dueToday),
    notDue: toBucket(notDue),
    byGroup,
    topCustomers: [...perCustomer.values()].sort((a, b) => b.totalDebt - a.totalDebt || a.name.localeCompare(b.name, 'vi')).slice(0, 10),
    asOf: now.toISOString(),
    isDemo: SEED_SAMPLE_DATA,
  }
}

export const mockReportService: ReportService = {
  revenue: (filter) => delay(() => buildRevenueReport(getOrderStore().orders, filter)),
  inventory: () => delay(() => buildInventoryReport()),
  debt: (group) => delay(() => buildDebtReport(getOrderStore().orders, group)),
}
