import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MOCK_STAFF } from '../../shared/mocks/mockDirectory'
import { getVietnamDateKey, shiftDateKey } from '../../shared/utils/format'
import { buildManagementDashboard } from '../dashboard/buildDashboard'
import { getStockItems } from '../inventory/mocks/inventoryMock'
import { refreshOrderAmounts } from '../orders/lib/orderAmounts'
import { createDraftOrder } from '../orders/mocks/draftOrder'
import { getOrderStore, resetOrderStore } from '../orders/mocks/orderStore'
import { mockOrderService } from '../orders/services/mockOrderService'
import { shellInput } from '../orders/services/shellTestHelpers'
import type { OrderViewer } from '../orders/types'
import { buildDebtReport, buildInventoryReport, buildRevenueReport } from './mocks/mockReportService'
import { borrowedShellsOf, debtRecordsOf, totalDebtOf } from './readModel/orderReadModel'

const manager: OrderViewer = { id: 'u-manager', roles: ['MANAGER'] }
const today = () => getVietnamDateKey()
const todayRange = () => ({ from: today(), to: today() })
const wide = () => ({ from: shiftDateKey(today(), -60), to: shiftDateKey(today(), 1) })

beforeEach(() => {
  resetOrderStore()
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
})
afterEach(() => vi.useRealTimers())

async function run<T>(promise: Promise<T>): Promise<T> {
  const settled = promise.then((value) => ({ value }), (error: unknown) => ({ error }))
  await vi.advanceTimersByTimeAsync(1_000)
  const result = await settled
  if ('error' in result) throw result.error
  return result.value
}

const orders = () => getOrderStore().orders
const revenue = (group: 'ALL' | 'LE' | 'QUAN' = 'ALL', range = todayRange()) => buildRevenueReport(orders(), { range, granularity: 'DAY', group })
const dashboard = () => buildManagementDashboard({ now: new Date(), orders: orders(), stock: getStockItems() })
const debt = (group: 'ALL' | 'LE' | 'QUAN' = 'ALL') => buildDebtReport(orders(), group)
const current = (id: string) => orders().find((order) => order.id === id)!

/** Thu nợ sau hoàn thành: giống helper ở test Dashboard; thay bằng `orders/services/debtPayments.ts` của 04A khi gộp. */
function collectDebt(orderId: string, amount: number): void {
  const store = getOrderStore()
  const index = store.orders.findIndex((order) => order.id === orderId)
  const order = store.orders[index]!
  const customer = store.customers.find((item) => item.id === order.customer.id)
  const payment = { id: `${order.id}-debt-${order.payments.length + 1}`, paidAt: new Date().toISOString(), amount, method: 'Tiền mặt', receivedBy: MOCK_STAFF.manager }
  store.orders[index] = refreshOrderAmounts({ ...order, payments: [...order.payments, payment] }, {
    group: order.customer.group, paymentTermDays: customer?.paymentTermDays, debtPeriodDays: customer?.debtPeriodDays,
  })
}

describe('báo cáo doanh thu từ đơn thật', () => {
  it('tổng doanh thu và số đơn khớp từng đơn hoàn thành trong khoảng; nhóm LE + QUAN = tất cả', () => {
    const range = wide()
    const report = revenue('ALL', range)
    const done = orders().filter((order) => order.status === 'HOAN_THANH')
    expect(done.length).toBeGreaterThan(0)
    expect(report.current.revenue).toBe(done.reduce((sum, order) => sum + order.goodsAmount, 0))
    expect(report.current.orderCount).toBe(done.length)
    expect(report.revenueByGroup.LE + report.revenueByGroup.QUAN).toBe(report.current.revenue)
    expect(revenue('LE', range).current.revenue).toBe(report.revenueByGroup.LE)
    expect(revenue('QUAN', range).current.revenue).toBe(report.revenueByGroup.QUAN)
    expect(report.buckets.reduce((sum, bucket) => sum + bucket.revenue, 0)).toBe(report.current.revenue)
  })

  it('số đơn hủy đếm đơn HUY theo ngày hủy; đơn nháp không vào chỉ số nào', () => {
    const report = revenue('ALL', wide())
    expect(report.current.cancelledOrders).toBe(orders().filter((order) => order.status === 'HUY').length)
    expect(report.current.orderCount).toBe(orders().filter((order) => order.status === 'HOAN_THANH').length)
  })

  it('kết quả xác định: gọi lại cho cùng dữ liệu ra cùng số (không còn số ngẫu nhiên)', () => {
    expect(revenue('ALL', wide())).toEqual({ ...revenue('ALL', wide()), generatedAt: expect.any(String) })
  })

  it('không còn chỉ số cọc vỏ trong báo cáo', () => {
    expect(Object.keys(revenue().current).sort()).toEqual(['cancelledOrders', 'orderCount', 'revenue'])
  })
})

describe('báo cáo tồn và công nợ từ cùng nguồn', () => {
  it('tồn khớp kho đơn chuẩn và khớp mục tồn của Dashboard', () => {
    const report = buildInventoryReport()
    const products = getOrderStore().products
    expect(report.rows.map((row) => row.productId)).toEqual(products.map((product) => product.id))
    expect(report.totalFullContainers).toBe(dashboard().stock.fullCylinders)
    expect(report.totalEmptyShells).toBe(dashboard().stock.emptyShells)
    expect(report.belowMinCount).toBe(dashboard().stock.belowMinimumCount)
  })

  it('tổng nợ bằng tổng debtAmount các đơn chưa hủy; nhóm LE + QUAN = tất cả; mỗi khách một dòng', () => {
    const all = debt('ALL')
    const expected = orders().filter((order) => order.status !== 'HUY').reduce((sum, order) => sum + order.debtAmount, 0)
    expect(expected).toBeGreaterThan(0)
    expect(all.totalDebt).toBe(expected)
    expect(all.totalDebt).toBe(totalDebtOf(debtRecordsOf(orders())))
    expect(all.overdue.amount + all.dueToday.amount + all.notDue.amount).toBe(all.totalDebt)
    expect(all.byGroup.LE.total + all.byGroup.QUAN.total).toBe(all.totalDebt)
    expect(debt('LE').totalDebt).toBe(all.byGroup.LE.total)
    expect(debt('QUAN').totalDebt).toBe(all.byGroup.QUAN.total)
    expect(new Set(all.topCustomers.map((row) => row.customerId)).size).toBe(all.topCustomers.length)
  })
})

describe('chuỗi nghiệp vụ đi qua đơn thật, đối chiếu Báo cáo và Dashboard', () => {
  it('nháp → vỏ mượn → thu thiếu → hoàn thành → thu nợ → hủy', async () => {
    getOrderStore().customers.find((customer) => customer.id === 'c-quan-sau')!.paymentTermDays = 1
    const baseRevenue = revenue('QUAN')
    const baseDebt = debt('QUAN')
    const baseBorrowed = borrowedShellsOf(orders()).reduce((sum, item) => sum + item.shellCount, 0)

    // 1. Tạo nháp: không doanh thu, không nợ, không đổi tồn.
    const draft = createDraftOrder(getOrderStore(), { customerId: 'c-quan-sau', lines: [{ productId: 'p-gas12-hp', quantity: 2 }] })
    expect(revenue('QUAN').current).toEqual(baseRevenue.current)
    expect(debt('QUAN').totalDebt).toBe(baseDebt.totalDebt)

    // 2. Vỏ mượn + thu 300.000đ: nợ đúng 510.000đ, đúng một lần, ở cả Báo cáo lẫn Dashboard.
    await run(mockOrderService.confirmShell(draft.id, shellInput(draft, 'borrow'), manager))
    await run(mockOrderService.confirmPayment(draft.id, { amount: 300_000 }, manager))
    await expect(run(mockOrderService.confirmPayment(draft.id, { amount: 300_000 }, manager))).rejects.toMatchObject({ code: 'PAYMENT_ALREADY_CONFIRMED' })
    expect(debt('QUAN').totalDebt).toBe(baseDebt.totalDebt + 510_000)
    expect(debt('QUAN').notDue.amount + debt('QUAN').dueToday.amount + debt('QUAN').overdue.amount).toBe(baseDebt.totalDebt + 510_000)
    expect(revenue('QUAN').current.revenue).toBe(baseRevenue.current.revenue) // vẫn là nháp
    expect(borrowedShellsOf(orders()).reduce((sum, item) => sum + item.shellCount, 0)).toBe(baseBorrowed + 2)

    // 3. Hoàn thành: doanh thu +810.000đ (tiền hàng, không trừ nợ); Báo cáo và Dashboard cùng một số.
    await run(mockOrderService.complete(draft.id, manager))
    expect(revenue('QUAN').current.revenue).toBe(baseRevenue.current.revenue + 810_000)
    expect(revenue('QUAN').current.orderCount).toBe(baseRevenue.current.orderCount + 1)
    expect(revenue('ALL').current.revenue).toBe(dashboard().todayRevenue.amount)
    expect(revenue('ALL').current.orderCount).toBe(dashboard().todayOrders.completed)
    await expect(run(mockOrderService.complete(draft.id, manager))).rejects.toMatchObject({ code: 'ORDER_NOT_DRAFT' })
    expect(revenue('QUAN').current.revenue).toBe(baseRevenue.current.revenue + 810_000)

    // 4. Thu nợ: nợ giảm đúng số tiền thu, doanh thu không đổi, Báo cáo = Dashboard = tổng debtAmount.
    collectDebt(draft.id, 200_000)
    expect(debt('QUAN').totalDebt).toBe(baseDebt.totalDebt + 310_000)
    expect(debt('ALL').totalDebt).toBe(totalDebtOf(debtRecordsOf(orders())))
    expect(dashboard().dueDebts.filter((item) => item.customerId === 'c-quan-sau')).toMatchObject([{ amount: 310_000 }])
    expect(revenue('QUAN').current.revenue).toBe(baseRevenue.current.revenue + 810_000)
    collectDebt(draft.id, 310_000)
    expect(debt('QUAN').totalDebt).toBe(baseDebt.totalDebt)
    expect(current(draft.id).debtAmount).toBe(0)

    // 5. 06-A: đơn đã hoàn thành khóa hẳn, không hủy được; doanh thu giữ nguyên, không có đơn hủy mới.
    await expect(run(mockOrderService.cancel(draft.id, { reason: 'Nhập nhầm khách, lập lại đơn khác' }, manager))).rejects.toMatchObject({ code: 'ORDER_NOT_DRAFT' })
    expect(revenue('QUAN').current.revenue).toBe(baseRevenue.current.revenue + 810_000)
    expect(revenue('QUAN').current.cancelledOrders).toBe(baseRevenue.current.cancelledOrders)
  })

  it('xác nhận 0đ: toàn bộ số còn phải thu thành nợ, không có thanh toán, không có doanh thu cho đến khi hoàn thành', async () => {
    const baseDebt = debt('LE')
    const baseRevenue = revenue('LE')
    const draft = createDraftOrder(getOrderStore(), { customerId: 'c-le-mai', lines: [{ productId: 'p-gas12-hp', quantity: 1 }] })
    await run(mockOrderService.confirmShell(draft.id, shellInput(draft, 'exchange'), manager))
    await run(mockOrderService.confirmPayment(draft.id, { amount: 0 }, manager))
    expect(current(draft.id)).toMatchObject({ paidAmount: 0, payments: [], debtAmount: 435_000 })
    expect(debt('LE').totalDebt).toBe(baseDebt.totalDebt + 435_000)
    expect(revenue('LE').current.revenue).toBe(baseRevenue.current.revenue)
  })
})

describe('Mock/Live không bị phá', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.resetModules()
  })

  it('Live (VITE_USE_MOCK=false): Kho, Báo cáo và Dashboard đều gọi API thật /api/v1/*', async () => {
    vi.stubEnv('VITE_USE_MOCK', 'false')
    vi.stubEnv('VITE_API_BASE_URL', 'https://api.example.com')
    const fetchMock = vi.fn().mockImplementation(async () =>
      new Response(JSON.stringify({ success: true, data: { items: [] }, message: 'OK', timestamp: '2026-12-25T00:00:00Z' })),
    )
    vi.stubGlobal('fetch', fetchMock)
    vi.resetModules()
    const { reportService } = await import('./services/reportService')
    const { dashboardService } = await import('../dashboard/services/dashboardService')
    const { inventoryService } = await import('../inventory/services/inventoryService')
    await reportService.revenue({ range: todayRange(), granularity: 'DAY', group: 'ALL' })
    await reportService.inventory()
    await reportService.debt('ALL')
    await reportService.shipperSettlement(today())
    await reportService.shipperPerformance(todayRange())
    await reportService.refillReminders()
    await dashboardService.getDashboard()
    await expect(inventoryService.getOverview()).resolves.toEqual({ items: [] })
    const urls = fetchMock.mock.calls.map((c) => String(c[0]))
    expect(urls.some((u) => u.includes('/api/v1/reports/revenue'))).toBe(true)
    expect(urls.some((u) => u.includes('/api/v1/reports/inventory'))).toBe(true)
    expect(urls.some((u) => u.includes('/api/v1/reports/debts'))).toBe(true)
    expect(urls.some((u) => u.includes('/api/v1/reports/shipper-settlement'))).toBe(true)
    expect(urls.some((u) => u.includes('/api/v1/reports/shipper-performance'))).toBe(true)
    expect(urls.some((u) => u.includes('/api/v1/reports/refill-reminders'))).toBe(true)
    expect(urls.some((u) => u.includes('/api/v1/dashboard'))).toBe(true)
    expect(urls.some((u) => u.includes('/api/v1/inventory'))).toBe(true)
    vi.unstubAllGlobals()
  })
})

/** Kiểm tra tĩnh trên mã nguồn (không phải test): ranh giới phạm vi 04B được giữ. */
describe('ranh giới nguồn dữ liệu của 04B', () => {
  const sources = import.meta.glob('/src/features/{dashboard,reports,inventory}/**/*.{ts,tsx}', { query: '?raw', import: 'default', eager: true }) as Record<string, string>
  const production = Object.entries(sources).filter(([path]) => !/\.test\.tsx?$/.test(path))

  it('có mã nguồn để kiểm tra', () => {
    expect(production.length).toBeGreaterThan(20)
  })

  it('không import từ debts/ hay customers/, không dùng createSeedCustomers', () => {
    for (const [path, text] of production) {
      expect(text, path).not.toMatch(/from\s+['"][^'"]*\/(debts|customers)\//)
      expect(text, path).not.toMatch(/createSeedCustomers/)
    }
  })

  it('không còn SHIPPER, STAFF, MY_DELIVERY_READ, isOwnDeliveryScope, isShipperScope', () => {
    for (const [path, text] of production) {
      expect(text, path).not.toMatch(/SHIPPER|MY_DELIVERY_READ|isOwnDeliveryScope|isShipperScope|'STAFF'|StaffView|ShipperView/)
    }
  })
})
