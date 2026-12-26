import { SEED_SAMPLE_DATA } from '../../../shared/config/seedData'
import { addDaysIso, todayIsoDate } from '../../../shared/utils/date'
import { inventoryItemOf } from '../../inventory/stockItems'
import { getOrderStore } from '../../orders/mocks/orderStore'
import type { OrderDetail } from '../../orders/types'
import { buildBuckets, previousRange, rangeLengthDays } from '../dateRange'
import { cancelledDayOf, completedOrdersOf, dateKeyOf, debtRecordsOf } from '../readModel/orderReadModel'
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
  RefillReminderItem,
  RefillReminderReport,
  RevenueReport,
  RevenueTotals,
  ShipperOrderSummary,
  ShipperPerformanceReport,
  ShipperPerformanceRow,
  ShipperSettlementReport,
  ShipperSettlementRow,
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
  let shellSalesAmount = 0
  let storePayoutAmount = 0
  let cashCollectedAmount = 0
  for (const entry of completedOrdersOf(orders)) {
    if (!groups.includes(entry.order.customer.group) || !inRange(entry.day, filter.range)) continue
    shellSalesAmount += entry.order.shellChargeAmount
    storePayoutAmount += entry.order.storePayoutAmount
    cashCollectedAmount += entry.order.paidAmount
  }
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
    shellSalesAmount,
    storePayoutAmount,
    cashCollectedAmount,
    netCashFlow: cashCollectedAmount - storePayoutAmount,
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

function diffIsoDays(fromIso: string, toIso: string): number {
  const fromMs = Date.parse(`${fromIso}T00:00:00Z`)
  const toMs = Date.parse(`${toIso}T00:00:00Z`)
  if (!Number.isFinite(fromMs) || !Number.isFinite(toMs)) return 0
  return Math.round((toMs - fromMs) / 86_400_000)
}

export function buildShipperSettlementReport(orders: readonly OrderDetail[], date?: string, now: Date = new Date()): ShipperSettlementReport {
  const day = date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : todayIsoDate(now)
  const store = getOrderStore()
  const deliveryById = new Map(store.deliveryPeople.map((p) => [p.id, p]))
  const grouped = new Map<string, OrderDetail[]>()

  for (const order of orders) {
    if (order.status === 'HUY' || order.fulfillment !== 'GIAO_TAN_NOI' || !order.shipper) continue
    if (dateKeyOf(order.createdAt) !== day) continue
    const list = grouped.get(order.shipper.id) ?? []
    list.push(order)
    grouped.set(order.shipper.id, list)
  }

  const rows: ShipperSettlementRow[] = []
  let sumOrders = 0
  let sumDrafts = 0
  let sumNetCash = 0
  let sumDebt = 0
  let sumRet12 = 0
  let sumRet45 = 0

  for (const [personId, list] of grouped.entries()) {
    const person = deliveryById.get(personId)
    const first = list[0]!
    let completedOrders = 0
    let draftOrders = 0
    let totalAmount = 0
    let cashCollected = 0
    let storePayoutTotal = 0
    let debtCreated = 0
    let shellsDelivered12 = 0
    let shellsDelivered45 = 0
    let shellsReturned12 = 0
    let shellsReturned45 = 0
    let shellsBorrowed12 = 0
    let shellsBorrowed45 = 0
    const orderSummaries: ShipperOrderSummary[] = []

    for (const o of list) {
      if (o.status === 'HOAN_THANH') completedOrders += 1
      if (o.status === 'NHAP') draftOrders += 1
      totalAmount += o.totalAmount
      cashCollected += o.paidAmount
      storePayoutTotal += o.storePayoutAmount
      debtCreated += o.debtAmount

      let oDeliv12 = 0
      let oDeliv45 = 0
      for (const line of o.lines) {
        if (line.shell?.size === 'NHO') oDeliv12 += line.quantity
        else if (line.shell?.size === 'LON') oDeliv45 += line.quantity
      }
      let oRet12 = 0
      let oRet45 = 0
      let oBor12 = 0
      let oBor45 = 0
      if (o.shell) {
        for (const alloc of o.shell.allocations) {
          if (alloc.size === 'NHO') {
            oRet12 += alloc.exchange
            oBor12 += alloc.borrow
          } else {
            oRet45 += alloc.exchange
            oBor45 += alloc.borrow
          }
        }
        for (const bb of o.shell.buybacks) {
          if (bb.size === 'NHO') oRet12 += bb.quantity
          else oRet45 += bb.quantity
        }
      }

      shellsDelivered12 += oDeliv12
      shellsDelivered45 += oDeliv45
      shellsReturned12 += oRet12
      shellsReturned45 += oRet45
      shellsBorrowed12 += oBor12
      shellsBorrowed45 += oBor45

      orderSummaries.push({
        orderId: o.id,
        orderCode: o.code,
        customerName: o.customer.name,
        status: o.status,
        totalAmount: o.totalAmount,
        paidAmount: o.paidAmount,
        debtAmount: o.debtAmount,
        storePayoutAmount: o.storePayoutAmount,
        shellsReturned: oRet12 + oRet45,
        shellsBorrowed: oBor12 + oBor45,
      })
    }

    const netCashToSubmit = cashCollected - storePayoutTotal
    sumOrders += list.length
    sumDrafts += draftOrders
    sumNetCash += netCashToSubmit
    sumDebt += debtCreated
    sumRet12 += shellsReturned12
    sumRet45 += shellsReturned45

    rows.push({
      shipperId: personId,
      shipperName: person?.fullName ?? first.shipper!.fullName,
      shipperPhone: person?.phone ?? '',
      shipperStatus: person?.status ?? 'DANG_LAM',
      totalOrders: list.length,
      completedOrders,
      draftOrders,
      totalAmount,
      cashCollected,
      storePayoutTotal,
      netCashToSubmit,
      debtCreated,
      shellsDelivered12,
      shellsDelivered45,
      shellsReturned12,
      shellsReturned45,
      shellsBorrowed12,
      shellsBorrowed45,
      orders: orderSummaries,
    })
  }

  rows.sort((a, b) => a.shipperName.localeCompare(b.shipperName, 'vi'))

  return {
    date: day,
    totalOrders: sumOrders,
    pendingDrafts: sumDrafts,
    totalNetCashToSubmit: sumNetCash,
    totalDebtCreated: sumDebt,
    totalShellsReturned12: sumRet12,
    totalShellsReturned45: sumRet45,
    shippers: rows,
    asOf: now.toISOString(),
    isDemo: SEED_SAMPLE_DATA,
  }
}

export function buildRefillReminderReport(orders: readonly OrderDetail[], now: Date = new Date()): RefillReminderReport {
  const today = todayIsoDate(now)
  const store = getOrderStore()
  const customerById = new Map(store.customers.map((c) => [c.id, c]))

  interface CustomerGasStat {
    customerId: string
    name: string
    phone: string
    address: string
    group: CustomerGroup
    orderIds: Set<string>
    firstDate: string
    lastDate: string
    lastCompletedAt: string
    lastProductId: string
    lastProductName: string
    lastQuantity: number
  }

  const byCustomer = new Map<string, CustomerGasStat>()
  for (const entry of completedOrdersOf(orders)) {
    const grp = entry.order.customer.group
    if (grp !== 'LE' && grp !== 'QUAN') continue
    const gasLine = entry.order.lines.find((line) => line.shell !== null)
    if (!gasLine) continue
    const existing = byCustomer.get(entry.order.customer.id)
    if (!existing) {
      byCustomer.set(entry.order.customer.id, {
        customerId: entry.order.customer.id,
        name: entry.order.customer.name,
        phone: entry.order.customer.phone,
        address: entry.order.customerAddress,
        group: grp,
        orderIds: new Set([entry.order.id]),
        firstDate: entry.day,
        lastDate: entry.day,
        lastCompletedAt: entry.completedAt,
        lastProductId: gasLine.productId ?? '',
        lastProductName: gasLine.productName,
        lastQuantity: gasLine.quantity,
      })
    } else {
      existing.orderIds.add(entry.order.id)
      if (entry.day < existing.firstDate) existing.firstDate = entry.day
      if (entry.completedAt > existing.lastCompletedAt) {
        existing.lastDate = entry.day
        existing.lastCompletedAt = entry.completedAt
        existing.lastProductId = gasLine.productId ?? ''
        existing.lastProductName = gasLine.productName
        existing.lastQuantity = gasLine.quantity
      }
    }
  }

  const items: RefillReminderItem[] = []
  for (const stat of byCustomer.values()) {
    const gasOrderCount = stat.orderIds.size
    const daysSince = Math.max(0, diffIsoDays(stat.lastDate, today))
    let estimatedCycleDays: number
    if (gasOrderCount >= 2) {
      const span = Math.max(1, diffIsoDays(stat.firstDate, stat.lastDate))
      const avg = Math.round(span / (gasOrderCount - 1))
      estimatedCycleDays = stat.group === 'QUAN' ? Math.max(3, Math.min(30, avg)) : Math.max(12, Math.min(45, avg))
    } else {
      estimatedCycleDays = stat.group === 'QUAN' ? 7 : 25
    }
    const daysUntilDue = estimatedCycleDays - daysSince
    if (daysUntilDue > 5) continue
    const customer = customerById.get(stat.customerId)
    items.push({
      customerId: stat.customerId,
      code: customer?.code ?? '',
      name: stat.name,
      phone: stat.phone,
      address: customer?.address ?? stat.address,
      group: stat.group,
      lastProductId: stat.lastProductId,
      lastProductName: stat.lastProductName,
      lastQuantity: stat.lastQuantity,
      lastOrderDate: stat.lastDate,
      gasOrderCount,
      estimatedCycleDays,
      daysSinceLastOrder: daysSince,
      daysUntilDue,
      urgency: daysUntilDue < 0 ? 'QUA_CHU_KY' : 'SAP_HET',
    })
  }

  items.sort((a, b) => a.daysUntilDue - b.daysUntilDue)
  const overdueCount = items.filter((i) => i.urgency === 'QUA_CHU_KY').length
  const dueSoonCount = items.filter((i) => i.urgency === 'SAP_HET').length

  return {
    totalCount: items.length,
    overdueCount,
    dueSoonCount,
    items,
    asOf: now.toISOString(),
    isDemo: SEED_SAMPLE_DATA,
  }
}

export function buildShipperPerformanceReport(
  orders: readonly OrderDetail[],
  range?: { from?: string; to?: string },
  now: Date = new Date(),
): ShipperPerformanceReport {
  const today = todayIsoDate(now)
  const yearStart = `${today.slice(0, 4)}-01-01`
  let from = range?.from && /^\d{4}-\d{2}-\d{2}$/.test(range.from) ? range.from : yearStart
  let to = range?.to && /^\d{4}-\d{2}-\d{2}$/.test(range.to) ? range.to : today
  if (from > to) [from, to] = [to, from]

  const store = getOrderStore()
  const activeRange: DateRange = { from, to }

  interface Accumulator {
    shipperId: string
    shipperName: string
    shipperPhone: string
    shipperStatus: 'DANG_LAM' | 'DA_NGHI'
    completedOrders: number
    activeDaySet: Set<string>
    totalOrderAmount: number
    goodsRevenue: number
    cashCollected: number
    cylinders12: number
    cylinders45: number
    otherItemsQty: number
  }

  const byPerson = new Map<string, Accumulator>()
  for (const person of store.deliveryPeople) {
    if (person.status !== 'DANG_LAM') continue
    byPerson.set(person.id, {
      shipperId: person.id,
      shipperName: person.fullName,
      shipperPhone: person.phone ?? '',
      shipperStatus: person.status,
      completedOrders: 0,
      activeDaySet: new Set(),
      totalOrderAmount: 0,
      goodsRevenue: 0,
      cashCollected: 0,
      cylinders12: 0,
      cylinders45: 0,
      otherItemsQty: 0,
    })
  }

  const personById = new Map(store.deliveryPeople.map((p) => [p.id, p]))
  for (const entry of completedOrdersOf(orders)) {
    const o = entry.order
    if (o.fulfillment !== 'GIAO_TAN_NOI' || !o.shipper) continue
    if (!inRange(entry.day, activeRange)) continue
    let acc = byPerson.get(o.shipper.id)
    if (!acc) {
      const person = personById.get(o.shipper.id)
      acc = {
        shipperId: o.shipper.id,
        shipperName: person?.fullName ?? o.shipper.fullName,
        shipperPhone: person?.phone ?? '',
        shipperStatus: person?.status ?? 'DA_NGHI',
        completedOrders: 0,
        activeDaySet: new Set(),
        totalOrderAmount: 0,
        goodsRevenue: 0,
        cashCollected: 0,
        cylinders12: 0,
        cylinders45: 0,
        otherItemsQty: 0,
      }
      byPerson.set(o.shipper.id, acc)
    }
    acc.completedOrders += 1
    acc.activeDaySet.add(entry.day)
    acc.totalOrderAmount += o.totalAmount
    acc.goodsRevenue += o.goodsAmount
    acc.cashCollected += o.paidAmount
    for (const line of o.lines) {
      if (line.shell?.size === 'NHO') acc.cylinders12 += line.quantity
      else if (line.shell?.size === 'LON') acc.cylinders45 += line.quantity
      else acc.otherItemsQty += line.quantity
    }
  }

  const sorted = [...byPerson.values()].sort(
    (a, b) => b.totalOrderAmount - a.totalOrderAmount || b.completedOrders - a.completedOrders || a.shipperName.localeCompare(b.shipperName, 'vi'),
  )

  const totalOrderAmount = sorted.reduce((s, r) => s + r.totalOrderAmount, 0)
  const totalGoodsRevenue = sorted.reduce((s, r) => s + r.goodsRevenue, 0)
  const totalCompletedOrders = sorted.reduce((s, r) => s + r.completedOrders, 0)
  const totalCylinders12 = sorted.reduce((s, r) => s + r.cylinders12, 0)
  const totalCylinders45 = sorted.reduce((s, r) => s + r.cylinders45, 0)
  const activeEmployeeCount = sorted.filter((r) => r.completedOrders > 0).length

  const employees: ShipperPerformanceRow[] = sorted.map((r, index) => {
    const totalCylinders = r.cylinders12 + r.cylinders45
    const averageOrderAmount = r.completedOrders > 0 ? Math.round(r.totalOrderAmount / r.completedOrders) : 0
    const revenueSharePercent = totalOrderAmount > 0 ? Math.round((r.totalOrderAmount * 1000) / totalOrderAmount) / 10 : 0
    return {
      rank: index + 1,
      shipperId: r.shipperId,
      shipperName: r.shipperName,
      shipperPhone: r.shipperPhone,
      shipperStatus: r.shipperStatus,
      completedOrders: r.completedOrders,
      activeDays: r.activeDaySet.size,
      totalOrderAmount: r.totalOrderAmount,
      goodsRevenue: r.goodsRevenue,
      cashCollected: r.cashCollected,
      averageOrderAmount,
      revenueSharePercent,
      cylinders12: r.cylinders12,
      cylinders45: r.cylinders45,
      totalCylinders,
      otherItemsQty: r.otherItemsQty,
    }
  })

  const top = employees.find((e) => e.completedOrders > 0) ?? null

  return {
    from,
    to,
    totalOrderAmount,
    totalGoodsRevenue,
    totalCompletedOrders,
    totalCylinders12,
    totalCylinders45,
    activeEmployeeCount,
    topPerformerName: top?.shipperName ?? null,
    topPerformerAmount: top?.totalOrderAmount ?? 0,
    employees,
    asOf: now.toISOString(),
    isDemo: SEED_SAMPLE_DATA,
  }
}

export const mockReportService: ReportService = {
  revenue: (filter) => delay(() => buildRevenueReport(getOrderStore().orders, filter)),
  inventory: () => delay(() => buildInventoryReport()),
  debt: (group) => delay(() => buildDebtReport(getOrderStore().orders, group)),
  shipperSettlement: (date) => delay(() => buildShipperSettlementReport(getOrderStore().orders, date)),
  refillReminders: () => delay(() => buildRefillReminderReport(getOrderStore().orders)),
  shipperPerformance: (range) => delay(() => buildShipperPerformanceReport(getOrderStore().orders, range)),
}
