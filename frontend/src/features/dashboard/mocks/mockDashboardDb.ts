import {
  addDays, addMonths, daysInMonth, diffDays, formatMonthLabel, formatShortDate, minuteOfDay, startOfMonth,
  startOfWeek, toDateKey, weekdayLabel, type DateKey,
} from '../utils/dates'
import type {
  BorrowedShellItem, DashboardMeta, DashboardPeriod, DebtSummary, DueDebtItem, LowStockItem, ManagementDashboard,
  RecentOrderItem, RevenueSeries, ShipperDashboard, StaffDashboard, TodayCustomerItem, TrendValue,
} from '../types'

/**
 * DỮ LIỆU MÔ PHỎNG cho dashboard (CHỈ nạp khi `VITE_USE_MOCK=true`). Không phải số liệu cửa hàng.
 * Toàn bộ là hàm thuần nhận `now`, nên kết quả xác định và kiểm thử được. Mỗi dashboard là một phép chiếu riêng
 * của cùng một "cơ sở dữ liệu giả": quản lý thấy tổng hợp, nhân viên thấy thao tác nhanh, shipper CHỈ thấy đơn của mình.
 */

export type MockOrderStatus = 'MOI' | 'HOAN_THANH' | 'HUY'

export interface MockOrder {
  id: string
  code: string
  customerId: string
  createdAt: string
  completedAt: string | null
  status: MockOrderStatus
  /** Tiền hàng sau giảm giá. Đây là cơ sở của doanh thu (BR-17). */
  goodsAmount: number
  /** Tiền cọc vỏ (V3). Khoản phải hoàn cho khách, KHÔNG phải doanh thu (BR-05b). */
  depositAmount: number
  /** Tổng tiền đã thu trên đơn (có thể gồm cọc, có thể bằng 0 khi ghi nợ). */
  paidAmount: number
  /** Phần tiền mặt thực tế do shipper được phân công thu khi giao; không vượt quá paidAmount. */
  shipperCashCollectedAmount: number
  shipperUsername: string | null
  shellsReturned: number
}

export interface MockCustomer {
  id: string
  name: string
  group: 'LE' | 'QUAN'
}

interface MockProduct {
  id: string
  name: string
  hasShell: boolean
  /** Bình đầy (sản phẩm có vỏ) hoặc tồn (sản phẩm khác). */
  stock: number
  emptyShells: number
  minimum: number
}

interface MockDebt {
  customerId: string
  dueDate: DateKey
  amount: number
}

interface MockBorrowedShell {
  customerId: string
  shellCount: number
  since: DateKey
}

export interface MockDataset {
  now: Date
  customers: readonly MockCustomer[]
  orders: readonly MockOrder[]
  products: readonly MockProduct[]
  debts: readonly MockDebt[]
  borrowedShells: readonly MockBorrowedShell[]
}

/** Shipper "khác" trong dữ liệu giả, dùng để chứng minh dữ liệu shipper không bị lộ cho nhau. */
export const OTHER_SHIPPER_USERNAME = 'demo.shipper2'
const OWN_SHIPPER_USERNAME = 'tvb'
/** Số ngày báo trước khi đến hạn (BR-27: cấu hình trong Cài đặt). */
const DUE_SOON_DAYS = 2
const HISTORY_DAYS = 215
const RECENT_LIMIT = 5

export const MOCK_CUSTOMERS: readonly MockCustomer[] = [
  { id: 'c1', name: 'Anh Tuấn', group: 'LE' },
  { id: 'c2', name: 'Quán Phở 24', group: 'QUAN' },
  { id: 'c3', name: 'Chị Hoa', group: 'LE' },
  { id: 'c4', name: 'Quán Cơm Ba', group: 'QUAN' },
  { id: 'c5', name: 'Anh Minh', group: 'LE' },
  { id: 'c6', name: 'Chị Lan', group: 'LE' },
  { id: 'c7', name: 'Quán Bún Bò Huế', group: 'QUAN' },
  { id: 'c8', name: 'Chị Mai', group: 'LE' },
  { id: 'c9', name: 'Quán Nướng Sáu', group: 'QUAN' },
  { id: 'c10', name: 'Anh Hải', group: 'LE' },
]

function seededRandom(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return state / 2 ** 32
  }
}

function hashKey(key: string): number {
  let hash = 7
  for (const char of key) hash = (Math.imul(hash, 31) + char.charCodeAt(0)) >>> 0
  return hash
}

function pick<T>(items: readonly T[], random: () => number): T {
  return items[Math.floor(random() * items.length)] as T
}

/**
 * Hôm nay phân công cố định để bản demo luôn đủ cả hai shipper (nếu để ngẫu nhiên, có ngày một shipper không có đơn
 * nào và không chứng minh được dữ liệu shipper không lẫn nhau). `index` 0 là đơn mới nhất.
 */
function todayShipper(index: number): string | null {
  if (index === 0) return null
  if (index === 1) return OWN_SHIPPER_USERNAME
  if (index === 2) return null
  return index % 3 === 0 ? OWN_SHIPPER_USERNAME : index % 3 === 1 ? OTHER_SHIPPER_USERNAME : null
}

function generateOrders(now: Date): MockOrder[] {
  const today = toDateKey(now)
  const drafts: Omit<MockOrder, 'code'>[] = []

  for (let back = 0; back <= HISTORY_DAYS; back++) {
    const day = addDays(today, -back)
    const random = seededRandom(hashKey(day))
    const count = 6 + Math.floor(random() * 9)
    const dayStart = Date.parse(`${day}T00:00:00+07:00`)
    const times: number[] =
      back === 0
        ? Array.from({ length: count }, (_, index) => now.getTime() - (index * 19 + 3) * 60_000).filter((time) => time >= dayStart)
        : Array.from({ length: count }, () => dayStart + (420 + Math.floor(random() * 690)) * 60_000)

    times.forEach((time, index) => {
      const customer = pick(MOCK_CUSTOMERS, random)
      const pending = back === 0 && index < 2
      const status: MockOrderStatus = pending ? 'MOI' : random() < 0.06 ? 'HUY' : 'HOAN_THANH'
      const goodsAmount = customer.group === 'QUAN' ? pick([1_200_000, 1_800_000, 2_400_000, 3_000_000], random) : pick([210_000, 420_000, 630_000], random)
      const depositAmount = customer.group === 'LE' && random() < 0.12 ? 300_000 : 0
      const onCredit = customer.group === 'QUAN' && random() < 0.6
      const delivery = random() < 0.45
      const randomShipper = delivery ? (random() < 0.5 ? OWN_SHIPPER_USERNAME : OTHER_SHIPPER_USERNAME) : null
      const shipperUsername = back === 0 ? todayShipper(index) : randomShipper
      const shellsReturned = customer.group === 'QUAN' ? 1 + Math.floor(random() * 3) : depositAmount === 0 && random() < 0.7 ? 1 : 0
      const createdAt = new Date(time).toISOString()

      // Tổng tiền đã thu trên đơn: đơn hoàn thành và không ghi nợ.
      const paidAmount = status === 'HOAN_THANH' && !onCredit
        ? goodsAmount + depositAmount
        : 0

      // Chỉ mô phỏng tiền mặt do shipper thu khi đơn được giao và đã hoàn thành.
      // Số tiền này là một phần của paidAmount, không phải tổng tiền thanh toán của đơn.
      const shipperCashCollectedAmount =
        status === 'HOAN_THANH' && shipperUsername !== null && paidAmount > 0
          ? pick([0, Math.floor(paidAmount / 2), paidAmount], random)
          : 0

      drafts.push({
        id: `o-${time}`,
        customerId: customer.id,
        createdAt,
        completedAt: status === 'HOAN_THANH' ? createdAt : null,
        status,
        goodsAmount,
        depositAmount,
        paidAmount,
        shipperCashCollectedAmount,
        shipperUsername,
        shellsReturned: status === 'HOAN_THANH' ? shellsReturned : 0,
      })
    })
  }

  drafts.sort((a, b) => a.createdAt.localeCompare(b.createdAt))
  return drafts.map((draft, index) => ({ ...draft, code: `HD-${String(index + 1).padStart(4, '0')}` }))
}

export function createMockDataset(now: Date, options: { empty?: boolean } = {}): MockDataset {
  if (options.empty) return { now, customers: MOCK_CUSTOMERS, orders: [], products: [], debts: [], borrowedShells: [] }
  const today = toDateKey(now)
  return {
    now,
    customers: MOCK_CUSTOMERS,
    orders: generateOrders(now),
    products: [
      { id: 'p1', name: 'Gas lớn · Hãng A', hasShell: true, stock: 8, emptyShells: 6, minimum: 15 },
      { id: 'p2', name: 'Gas lớn · Hãng B', hasShell: true, stock: 22, emptyShells: 7, minimum: 10 },
      { id: 'p3', name: 'Gas nhỏ · Hãng A', hasShell: true, stock: 20, emptyShells: 5, minimum: 15 },
      { id: 'p4', name: 'Gas nhỏ · Hãng B', hasShell: true, stock: 12, emptyShells: 3, minimum: 20 },
      { id: 'p5', name: 'Gạo 10kg', hasShell: false, stock: 40, emptyShells: 0, minimum: 20 },
      { id: 'p6', name: 'Nước thùng', hasShell: false, stock: 55, emptyShells: 0, minimum: 30 },
    ],
    debts: [
      { customerId: 'c4', dueDate: today, amount: 1_800_000 },
      { customerId: 'c6', dueDate: addDays(today, -2), amount: 650_000 },
      { customerId: 'c2', dueDate: addDays(today, 1), amount: 2_400_000 },
      { customerId: 'c9', dueDate: addDays(today, -5), amount: 1_350_000 },
      { customerId: 'c8', dueDate: addDays(today, 2), amount: 400_000 },
      { customerId: 'c10', dueDate: addDays(today, 9), amount: 520_000 },
    ],
    borrowedShells: [
      { customerId: 'c5', shellCount: 1, since: addDays(today, -40) },
      { customerId: 'c4', shellCount: 3, since: addDays(today, -52) },
      { customerId: 'c3', shellCount: 1, since: addDays(today, -26) },
      { customerId: 'c9', shellCount: 2, since: addDays(today, -11) },
    ],
  }
}

// ---------------------------------------------------------------- Doanh thu

/**
 * Doanh thu trong [start, end] (theo ngày giờ Việt Nam) = tổng TIỀN HÀNG của đơn HOAN_THANH (BR-17).
 * Không cộng tiền cọc vỏ (BR-05b), không tính đơn mới/đã hủy, và KHÔNG dựa vào số tiền đã thu: đơn ghi nợ
 * vẫn là doanh thu, còn tiền thu nợ của đơn cũ thì không phải doanh thu mới.
 * `capEndMinute`: chỉ lấy tới phút này của ngày cuối (so sánh "cùng giờ" với hôm nay chưa kết thúc).
 */
export function revenueOfRange(orders: readonly MockOrder[], start: DateKey, end: DateKey, capEndMinute?: number): number {
  let total = 0
  for (const order of orders) {
    if (order.status !== 'HOAN_THANH' || !order.completedAt) continue
    const key = toDateKey(order.completedAt)
    if (key < start || key > end) continue
    if (capEndMinute !== undefined && key === end && minuteOfDay(order.completedAt) > capEndMinute) continue
    total += order.goodsAmount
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

export function buildRevenueSeries(orders: readonly MockOrder[], period: DashboardPeriod, now: Date): RevenueSeries {
  const today = toDateKey(now)
  const nowMinute = minuteOfDay(now)
  const buckets = buildBuckets(period, today).map((range) => ({
    label: range.label,
    amount: revenueOfRange(orders, range.start, range.end),
    previousAmount: revenueOfRange(orders, range.previousStart, range.previousEnd, range.capPrevious ? nowMinute : undefined),
  }))
  const last = buckets[buckets.length - 1]
  return { buckets, comparisonLabel: COMPARISON_LABELS[period], latest: makeTrend(last?.amount ?? 0, last?.previousAmount ?? 0) }
}

// ---------------------------------------------------------------- Phép chiếu theo vai trò

function meta(now: Date): DashboardMeta {
  return { simulated: true, asOf: now.toISOString() }
}

function customerOf(dataset: MockDataset, id: string): MockCustomer {
  return dataset.customers.find((customer) => customer.id === id) ?? { id, name: 'Khách', group: 'LE' }
}

function todayOrders(dataset: MockDataset): MockOrder[] {
  const today = toDateKey(dataset.now)
  return dataset.orders.filter((order) => order.status !== 'HUY' && toDateKey(order.createdAt) === today)
}

function recentOrders(dataset: MockDataset): RecentOrderItem[] {
  return [...dataset.orders]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, RECENT_LIMIT)
    .map((order) => ({
      orderId: order.id,
      code: order.code,
      customerName: customerOf(dataset, order.customerId).name,
      createdAt: order.createdAt,
      status: order.status,
      totalAmount: order.goodsAmount + order.depositAmount,
    }))
}

function dueDebts(dataset: MockDataset): { items: DueDebtItem[]; summary: DebtSummary } {
  const today = toDateKey(dataset.now)
  const items = dataset.debts
    .filter((debt) => diffDays(debt.dueDate, today) <= DUE_SOON_DAYS)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
    .map((debt) => ({ customerId: debt.customerId, customerName: customerOf(dataset, debt.customerId).name, dueDate: debt.dueDate, amount: debt.amount }))
  return {
    items,
    summary: {
      customerCount: new Set(items.map((item) => item.customerId)).size,
      overdueCount: items.filter((item) => item.dueDate < today).length,
      totalAmount: items.reduce((sum, item) => sum + item.amount, 0),
    },
  }
}

function borrowedShells(dataset: MockDataset): BorrowedShellItem[] {
  return [...dataset.borrowedShells]
    .sort((a, b) => a.since.localeCompare(b.since))
    .map((item) => ({ customerId: item.customerId, customerName: customerOf(dataset, item.customerId).name, shellCount: item.shellCount, since: item.since }))
}

function lowStock(dataset: MockDataset): LowStockItem[] {
  return dataset.products
    .filter((product) => product.stock < product.minimum)
    .map((product) => ({ productId: product.id, name: product.name, stock: product.stock, minimum: product.minimum }))
}

export function buildManagementDashboard(dataset: MockDataset): ManagementDashboard {
  const { now, orders } = dataset
  const today = toDateKey(now)
  const nowMinute = minuteOfDay(now)
  const todays = todayOrders(dataset)
  const debts = dueDebts(dataset)
  const low = lowStock(dataset)
  return {
    view: 'management',
    meta: meta(now),
    // So với hôm qua CÙNG GIỜ để buổi sáng không bị hiện "giảm" chỉ vì mới bán nửa ngày.
    todayRevenue: makeTrend(revenueOfRange(orders, today, today), revenueOfRange(orders, addDays(today, -1), addDays(today, -1), nowMinute)),
    todayOrders: { total: todays.length, delivery: todays.filter((order) => order.shipperUsername !== null).length, counter: todays.filter((order) => order.shipperUsername === null).length },
    stock: {
      fullCylinders: dataset.products.filter((product) => product.hasShell).reduce((sum, product) => sum + product.stock, 0),
      emptyShells: dataset.products.reduce((sum, product) => sum + product.emptyShells, 0),
      belowMinimumCount: low.length,
    },
    debts: debts.summary,
    revenue: orders.length === 0 ? {} : { day: buildRevenueSeries(orders, 'day', now), week: buildRevenueSeries(orders, 'week', now), month: buildRevenueSeries(orders, 'month', now) },
    lowStock: low,
    dueDebts: debts.items,
    borrowedShells: borrowedShells(dataset),
    recentOrders: recentOrders(dataset),
  }
}

export function buildStaffDashboard(dataset: MockDataset): StaffDashboard {
  const debts = dueDebts(dataset)
  const shells = borrowedShells(dataset)
  const byCustomer = new Map<string, TodayCustomerItem>()
  for (const order of todayOrders(dataset)) {
    const customer = customerOf(dataset, order.customerId)
    const existing = byCustomer.get(customer.id)
    byCustomer.set(customer.id, {
      customerId: customer.id,
      customerName: customer.name,
      group: customer.group,
      orderCount: (existing?.orderCount ?? 0) + 1,
      lastOrderAt: existing && existing.lastOrderAt > order.createdAt ? existing.lastOrderAt : order.createdAt,
    })
  }
  return {
    view: 'staff',
    meta: meta(dataset.now),
    todayOrderCount: todayOrders(dataset).length,
    todayCustomers: [...byCustomer.values()].sort((a, b) => b.lastOrderAt.localeCompare(a.lastOrderAt)),
    debts: debts.summary,
    borrowedShellTotal: shells.reduce((sum, item) => sum + item.shellCount, 0),
    dueDebts: debts.items,
    borrowedShells: shells,
    recentOrders: recentOrders(dataset),
  }
}

/** CHỈ đơn gắn với `username` (UC-25, BR-16). Dữ liệu của shipper khác không bao giờ vào kết quả. */
export function buildShipperDashboard(dataset: MockDataset, username: string): ShipperDashboard {
  const today = toDateKey(dataset.now)
  const own = dataset.orders.filter((order) => order.shipperUsername === username && toDateKey(order.createdAt) === today)
  const delivered = own.filter((order) => order.status === 'HOAN_THANH')
  return {
    view: 'shipper',
    meta: meta(dataset.now),
    deliveredCount: delivered.length,
    collectedAmount: delivered.reduce((sum, order) => sum + order.shipperCashCollectedAmount, 0),
    shellsReturned: delivered.reduce((sum, order) => sum + order.shellsReturned, 0),
    orders: [...own]
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((order) => ({
        orderId: order.id,
        code: order.code,
        customerName: customerOf(dataset, order.customerId).name,
        createdAt: order.createdAt,
        status: order.status,
        collectedAmount: order.status === 'HOAN_THANH' ? order.shipperCashCollectedAmount : 0,
        shellsReturned: order.shellsReturned,
      })),
  }
}
