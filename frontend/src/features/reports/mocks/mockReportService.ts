import { addDaysIso, todayIsoDate } from '../../../shared/utils/date'
import { createSeedCustomers } from '../../customers/mocks/customerMockData'
import { buildBuckets, previousRange, rangeLengthDays } from '../dateRange'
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
 * DỮ LIỆU DEMO, sinh ngẫu nhiên có hạt giống từ ngày (cùng ngày luôn ra cùng số). Không phải số liệu của
 * Gas Gia Huy. Mock đóng vai backend: tự tổng hợp và tính chênh lệch để giao diện chỉ hiển thị.
 */
const LATENCY_MS = 300
const delay = <T>(compute: () => T): Promise<T> => new Promise((resolve) => setTimeout(() => resolve(compute()), LATENCY_MS))

function unitHash(text: string): number {
  let h = 2166136261
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  h ^= h >>> 15
  h = Math.imul(h, 2246822507)
  h ^= h >>> 13
  return (h >>> 0) / 4294967296
}

interface DayRow {
  revenue: Record<CustomerGroup, number>
  orders: Record<CustomerGroup, number>
  cancelled: Record<CustomerGroup, number>
  depositCollected: Record<CustomerGroup, number>
  depositRefunded: Record<CustomerGroup, number>
}

const roundThousand = (value: number) => Math.round(value / 1000) * 1000
const cache = new Map<string, DayRow>()

function dayRow(date: string): DayRow {
  const cached = cache.get(date)
  if (cached) return cached
  const [year, month, day] = date.split('-').map(Number)
  const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay()
  const weekendFactor = weekday === 0 ? 0.7 : weekday === 6 ? 1.15 : 1
  const r = (salt: string) => unitHash(`${date}:${salt}`)
  const leOrders = Math.round((8 + r('le') * 9) * weekendFactor)
  const quanOrders = Math.round((2 + r('quan') * 4) * weekendFactor)
  const row: DayRow = {
    orders: { LE: leOrders, QUAN: quanOrders },
    revenue: {
      LE: roundThousand(leOrders * (700_000 + r('le-t') * 900_000)),
      QUAN: roundThousand(quanOrders * (2_900_000 + r('quan-t') * 3_100_000)),
    },
    cancelled: { LE: Math.floor(r('le-c') * 2.2), QUAN: Math.floor(r('quan-c') * 1.4) },
    depositCollected: { LE: Math.floor(r('le-d') * 3) * 800_000, QUAN: Math.floor(r('quan-d') * 2) * 800_000 },
    depositRefunded: { LE: Math.floor(r('le-r') * 2.5) * 800_000, QUAN: Math.floor(r('quan-r') * 1.5) * 800_000 },
  }
  cache.set(date, row)
  return row
}

function totals(range: DateRange, groups: readonly CustomerGroup[]): RevenueTotals {
  const result: RevenueTotals = { revenue: 0, orderCount: 0, depositCollected: 0, depositRefunded: 0, cancelledOrders: 0 }
  for (let date = range.from; date <= range.to; date = addDaysIso(date, 1)) {
    const row = dayRow(date)
    for (const group of groups) {
      result.revenue += row.revenue[group]
      result.orderCount += row.orders[group]
      result.depositCollected += row.depositCollected[group]
      result.depositRefunded += row.depositRefunded[group]
      result.cancelledOrders += row.cancelled[group]
    }
  }
  return result
}

function makeDelta(current: number, previous: number): Delta {
  return { amount: current - previous, percent: previous === 0 ? null : Math.round(((current - previous) / previous) * 1000) / 10 }
}

const INVENTORY_ROWS: readonly InventoryRow[] = [
  { productId: 'demo-sp-gas-lon', name: 'Gas bình lớn', unit: 'bình', hasShell: true, stockQty: 18, emptyShellQty: 12, minStock: 10 },
  { productId: 'demo-sp-gas-nho', name: 'Gas bình nhỏ', unit: 'bình', hasShell: true, stockQty: 6, emptyShellQty: 9, minStock: 8 },
  { productId: 'demo-sp-gao', name: 'Gạo (bao)', unit: 'bao', hasShell: false, stockQty: 25, emptyShellQty: null, minStock: 10 },
  { productId: 'demo-sp-nuoc', name: 'Nước uống (bình)', unit: 'bình', hasShell: false, stockQty: 4, emptyShellQty: null, minStock: 10 },
].map((item) => ({
  ...item,
  belowMin: item.stockQty < item.minStock,
  shortfall: Math.max(0, item.minStock - item.stockQty),
}))

export const mockReportService: ReportService = {
  revenue(filter) {
    return delay<RevenueReport>(() => {
      const groups: readonly CustomerGroup[] = filter.group === 'ALL' ? ['LE', 'QUAN'] : [filter.group]
      const prev = previousRange(filter.range)
      const shift = rangeLengthDays(filter.range)
      const current = totals(filter.range, groups)
      const previous = totals(prev, groups)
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
          LE: groups.includes('LE') ? totals(filter.range, ['LE']).revenue : 0,
          QUAN: groups.includes('QUAN') ? totals(filter.range, ['QUAN']).revenue : 0,
        },
        buckets: buildBuckets(filter.range, filter.granularity).map((bucket) => ({
          ...bucket,
          revenue: totals(bucket, groups).revenue,
          previousRevenue: totals({ from: addDaysIso(bucket.from, -shift), to: addDaysIso(bucket.to, -shift) }, groups).revenue,
          orderCount: totals(bucket, groups).orderCount,
        })),
        generatedAt: new Date().toISOString(),
        isDemo: true,
      }
    })
  },

  inventory() {
    return delay<InventoryReport>(() => ({
      totalFullContainers: INVENTORY_ROWS.filter((row) => row.hasShell).reduce((sum, row) => sum + row.stockQty, 0),
      totalEmptyShells: INVENTORY_ROWS.reduce((sum, row) => sum + (row.emptyShellQty ?? 0), 0),
      otherItemCount: INVENTORY_ROWS.filter((row) => !row.hasShell).length,
      belowMinCount: INVENTORY_ROWS.filter((row) => row.belowMin).length,
      rows: INVENTORY_ROWS.map((row) => ({ ...row })),
      asOf: new Date().toISOString(),
      isDemo: true,
    }))
  },

  debt(group) {
    return delay<DebtReport>(() => {
      const today = todayIsoDate()
      const customers = createSeedCustomers()
      const bucket = (): { amount: number; ids: Set<string> } => ({ amount: 0, ids: new Set() })
      const overdue = bucket()
      const dueToday = bucket()
      const notDue = bucket()
      const byGroup: DebtReport['byGroup'] = { LE: { total: 0, overdue: 0, customerCount: 0 }, QUAN: { total: 0, overdue: 0, customerCount: 0 } }
      const rows: DebtCustomerRow[] = []

      for (const customer of customers) {
        if (group !== 'ALL' && customer.group !== group) continue
        const open = customer.debts.filter((item) => item.remaining > 0)
        if (open.length === 0) continue
        let total = 0
        let late = 0
        for (const item of open) {
          const target = item.dueDate < today ? overdue : item.dueDate === today ? dueToday : notDue
          target.amount += item.remaining
          target.ids.add(customer.id)
          total += item.remaining
          if (item.dueDate < today) late += item.remaining
        }
        byGroup[customer.group].total += total
        byGroup[customer.group].overdue += late
        byGroup[customer.group].customerCount += 1
        rows.push({
          customerId: customer.id,
          code: customer.code,
          name: customer.name,
          group: customer.group,
          totalDebt: total,
          overdueDebt: late,
          earliestDueDate: open.map((item) => item.dueDate).sort()[0] ?? null,
        })
      }

      const toBucket = (value: { amount: number; ids: Set<string> }): DebtBucket => ({ amount: value.amount, customerCount: value.ids.size })
      return {
        group,
        totalDebt: overdue.amount + dueToday.amount + notDue.amount,
        overdue: toBucket(overdue),
        dueToday: toBucket(dueToday),
        notDue: toBucket(notDue),
        byGroup,
        topCustomers: rows.sort((a, b) => b.totalDebt - a.totalDebt).slice(0, 10),
        asOf: new Date().toISOString(),
        isDemo: true,
      }
    })
  },
}
