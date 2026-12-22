import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MOCK_STAFF } from '../../shared/mocks/mockDirectory'
import { getVietnamDateKey, shiftDateKey } from '../../shared/utils/format'
import { getStockItems } from '../inventory/mocks/inventoryMock'
import { refreshOrderAmounts } from '../orders/lib/orderAmounts'
import { createDraftOrder } from '../orders/mocks/draftOrder'
import { getOrderStore, resetOrderStore } from '../orders/mocks/orderStore'
import { mockOrderService } from '../orders/services/mockOrderService'
import { shellInput } from '../orders/services/shellTestHelpers'
import type { OrderViewer } from '../orders/types'
import { buildManagementDashboard } from './buildDashboard'

/**
 * TEST TÍCH HỢP: đi qua đơn THẬT trong kho đơn chuẩn (nháp → xác nhận vỏ → xác nhận tiền thiếu → hoàn thành → thu nợ → hủy)
 * bằng chính `mockOrderService`, rồi đối chiếu Dashboard sau từng bước. Không có số liệu dựng riêng cho Dashboard.
 */
const manager: OrderViewer = { id: 'u-manager', roles: ['MANAGER'] }

beforeEach(() => {
  resetOrderStore()
  // Chỉ giả lập bộ hẹn giờ để các lời gọi service có độ trễ giả không làm test chậm; đồng hồ vẫn là giờ thật.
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

const dash = () => buildManagementDashboard({ now: new Date(), orders: getOrderStore().orders, stock: getStockItems() })
const current = (orderId: string) => getOrderStore().orders.find((order) => order.id === orderId)!
const dueOf = (data: ReturnType<typeof dash>, customerId: string) => data.dueDebts.filter((item) => item.customerId === customerId)
const borrowedOf = (data: ReturnType<typeof dash>, customerId: string) => data.borrowedShells.find((item) => item.customerId === customerId)?.shellCount ?? 0
const tomorrow = () => shiftDateKey(getVietnamDateKey(), 1)

/**
 * Mô phỏng thu nợ SAU hoàn thành: cộng một lần thu tiền mặt vào `payments` của đơn rồi tính lại số liệu bằng đúng
 * `refreshOrderAmounts` của đơn. Task 04A sẽ thêm hàm thật `orders/services/debtPayments.ts` làm việc này; khi hàm đó được
 * gộp, thay helper này bằng hàm thật mà không đổi các khẳng định bên dưới.
 */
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

describe('đơn nháp', () => {
  it('tạo nháp không tạo nợ, không ghi doanh thu, không đổi tồn, không đổi vỏ đang mượn; chỉ tăng số đơn nháp hôm nay', () => {
    const base = dash()
    const draft = createDraftOrder(getOrderStore(), { customerId: 'c-quan-sau', lines: [{ productId: 'p-gas12-hp', quantity: 2 }] })
    const after = dash()

    expect(after.todayRevenue.amount).toBe(base.todayRevenue.amount)
    expect(after.debts).toEqual(base.debts)
    expect(after.dueDebts).toEqual(base.dueDebts)
    expect(after.stock).toEqual(base.stock)
    expect(after.lowStock).toEqual(base.lowStock)
    expect(after.borrowedShells).toEqual(base.borrowedShells)
    expect(after.revenue).toEqual(base.revenue)
    expect(after.todayOrders.total).toBe(base.todayOrders.total + 1)
    expect(after.todayOrders.draft).toBe(base.todayOrders.draft + 1)
    expect(after.todayOrders.completed).toBe(base.todayOrders.completed)
    // "Đơn gần đây" là 5 đơn có giờ tạo mới nhất trong kho đơn (dữ liệu mẫu có đơn đặt giờ cố định về sau trong ngày nên đơn vừa tạo
    // có thể chưa nằm đầu): so với chính kho đơn, và nếu đơn nháp có mặt thì phải mang đúng trạng thái và tổng tiền.
    const newest = [...getOrderStore().orders].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 5).map((order) => order.id)
    expect(after.recentOrders.map((item) => item.orderId)).toEqual(newest)
    const listed = after.recentOrders.find((item) => item.orderId === draft.id)
    if (listed) expect(listed).toMatchObject({ status: 'NHAP', totalAmount: draft.totalAmount })
  })
})

describe('chuỗi nghiệp vụ đơn quán: vỏ mượn, thu thiếu, hoàn thành, thu nợ, hủy', () => {
  it('Dashboard luôn khớp đơn sau từng bước, và mọi thao tác lặp (thử lại) không ghi trùng', async () => {
    // Hạn thanh toán 1 ngày để khoản nợ rơi vào cửa sổ "sắp đến hạn" của Dashboard.
    getOrderStore().customers.find((customer) => customer.id === 'c-quan-sau')!.paymentTermDays = 1
    const base = dash()
    const baseBorrowed = borrowedOf(base, 'c-quan-sau')
    const draft = createDraftOrder(getOrderStore(), { customerId: 'c-quan-sau', lines: [{ productId: 'p-gas12-hp', quantity: 2 }] })
    expect(draft.goodsAmount).toBe(810_000)

    // Khách quán mượn 2 vỏ: bỏ tiền vỏ cộng sẵn, ghi nợ vỏ (không ghi nợ tiền).
    await run(mockOrderService.confirmShell(draft.id, shellInput(draft, 'borrow'), manager))
    expect(current(draft.id).totalAmount).toBe(810_000)
    let data = dash()
    expect(borrowedOf(data, 'c-quan-sau')).toBe(baseBorrowed + 2)
    expect(data.debts).toEqual(base.debts)

    // Xác nhận thu 300.000đ: còn thiếu 510.000đ thành nợ của đúng đơn này, đúng một lần.
    await run(mockOrderService.confirmPayment(draft.id, { amount: 300_000 }, manager))
    expect(current(draft.id)).toMatchObject({ paidAmount: 300_000, debtAmount: 510_000, status: 'NHAP' })
    data = dash()
    expect(data.debts.totalAmount).toBe(base.debts.totalAmount + 510_000)
    expect(dueOf(data, 'c-quan-sau')).toEqual([{ customerId: 'c-quan-sau', customerName: 'Quán Cơm Bà Sáu', dueDate: tomorrow(), amount: 510_000 }])
    expect(data.todayRevenue.amount).toBe(base.todayRevenue.amount) // nháp chưa có doanh thu

    // Thử lại xác nhận tiền bị từ chối, không sinh nợ trùng.
    await expect(run(mockOrderService.confirmPayment(draft.id, { amount: 300_000 }, manager))).rejects.toMatchObject({ code: 'PAYMENT_ALREADY_CONFIRMED' })
    expect(dash().debts.totalAmount).toBe(base.debts.totalAmount + 510_000)

    // Hoàn thành: doanh thu = tiền hàng 810.000đ, KHÔNG trừ phần còn nợ; tồn trừ 2 bình đầy (06-A: trừ tồn khi hoàn thành, vỏ mượn không về kho).
    await run(mockOrderService.complete(draft.id, manager))
    data = dash()
    expect(data.todayRevenue.amount).toBe(base.todayRevenue.amount + 810_000)
    expect(data.todayOrders.completed).toBe(base.todayOrders.completed + 1)
    expect(data.todayOrders.draft).toBe(base.todayOrders.draft)
    expect(data.debts.totalAmount).toBe(base.debts.totalAmount + 510_000)
    expect(data.stock).toEqual({ ...base.stock, fullCylinders: base.stock.fullCylinders - 2 })

    // Thử lại hoàn thành bị từ chối, không cộng doanh thu hai lần.
    await expect(run(mockOrderService.complete(draft.id, manager))).rejects.toMatchObject({ code: 'ORDER_NOT_DRAFT' })
    expect(dash().todayRevenue.amount).toBe(base.todayRevenue.amount + 810_000)

    // Thu nợ 200.000đ: nợ giảm đúng số đó; tiền thu nợ KHÔNG phải doanh thu mới.
    collectDebt(draft.id, 200_000)
    expect(current(draft.id)).toMatchObject({ paidAmount: 500_000, debtAmount: 310_000 })
    data = dash()
    expect(dueOf(data, 'c-quan-sau')).toMatchObject([{ amount: 310_000 }])
    expect(data.debts.totalAmount).toBe(base.debts.totalAmount + 310_000)
    expect(data.todayRevenue.amount).toBe(base.todayRevenue.amount + 810_000)

    // Thu hết nợ: khoản nợ biến mất khỏi Dashboard, doanh thu vẫn không đổi.
    collectDebt(draft.id, 310_000)
    data = dash()
    expect(current(draft.id).debtAmount).toBe(0)
    expect(dueOf(data, 'c-quan-sau')).toEqual([])
    expect(data.debts).toEqual(base.debts)
    expect(data.todayRevenue.amount).toBe(base.todayRevenue.amount + 810_000)

    // Số vỏ đang mượn = số mượn trừ số đã trả sau từng lần thu hồi.
    await run(mockOrderService.returnShell(draft.id, 1, manager))
    expect(borrowedOf(dash(), 'c-quan-sau')).toBe(baseBorrowed + 1)
    await run(mockOrderService.returnShell(draft.id, 1, manager))
    expect(borrowedOf(dash(), 'c-quan-sau')).toBe(baseBorrowed)

    // 06-A: đơn đã hoàn thành khóa hẳn, không hủy được; doanh thu và tồn giữ nguyên.
    await expect(run(mockOrderService.cancel(draft.id, { reason: 'Nhập nhầm khách, lập lại đơn khác' }, manager))).rejects.toMatchObject({ code: 'ORDER_NOT_DRAFT' })
    data = dash()
    expect(data.todayRevenue.amount).toBe(base.todayRevenue.amount + 810_000)
    expect(data.recentOrders.find((item) => item.orderId === draft.id)).toMatchObject({ status: 'HOAN_THANH' })
  })

  it('hủy đơn đang nợ làm khoản nợ và vỏ mượn của đơn đó biến mất khỏi Dashboard', async () => {
    getOrderStore().customers.find((customer) => customer.id === 'c-quan-sau')!.paymentTermDays = 1
    const base = dash()
    const draft = createDraftOrder(getOrderStore(), { customerId: 'c-quan-sau', lines: [{ productId: 'p-gas12-hp', quantity: 1 }] })
    await run(mockOrderService.confirmShell(draft.id, shellInput(draft, 'borrow'), manager))
    await run(mockOrderService.confirmPayment(draft.id, { amount: 0 }, manager))
    // Xác nhận 0đ: khách nợ toàn bộ số còn phải thu, không phải giao dịch thanh toán 0.
    expect(current(draft.id)).toMatchObject({ paidAmount: 0, debtAmount: 405_000, payments: [] })
    expect(dash().debts.totalAmount).toBe(base.debts.totalAmount + 405_000)
    expect(borrowedOf(dash(), 'c-quan-sau')).toBe(borrowedOf(base, 'c-quan-sau') + 1)

    await run(mockOrderService.cancel(draft.id, { reason: '' }, manager))
    const after = dash()
    expect(after.debts).toEqual(base.debts)
    expect(borrowedOf(after, 'c-quan-sau')).toBe(borrowedOf(base, 'c-quan-sau'))
    expect(after.todayRevenue.amount).toBe(base.todayRevenue.amount)
  })
})

describe('khách lẻ', () => {
  it('nợ khách lẻ vào Dashboard theo hạn của kỳ thu nợ, đúng số còn thiếu, không đổi doanh thu', async () => {
    getOrderStore().customers.find((customer) => customer.id === 'c-le-mai')!.debtPeriodDays = 1
    const base = dash()
    const draft = createDraftOrder(getOrderStore(), { customerId: 'c-le-mai', lines: [{ productId: 'p-gas12-hp', quantity: 1 }] })
    await run(mockOrderService.confirmShell(draft.id, shellInput(draft, 'exchange'), manager))
    await run(mockOrderService.confirmPayment(draft.id, { amount: 100_000 }, manager))
    expect(current(draft.id)).toMatchObject({ debtAmount: 335_000, debtPeriodDays: 1 })

    const data = dash()
    expect(dueOf(data, 'c-le-mai')).toEqual([{ customerId: 'c-le-mai', customerName: 'Lê Thị Mai', dueDate: tomorrow(), amount: 335_000 }])
    expect(data.debts.totalAmount).toBe(base.debts.totalAmount + 335_000)
    expect(data.todayRevenue.amount).toBe(base.todayRevenue.amount)
  })
})
