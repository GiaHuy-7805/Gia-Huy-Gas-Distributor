import { beforeEach, describe, expect, it } from 'vitest'
import { todayIsoDate } from '../../shared/utils/date'
import { createDraftOrder } from '../orders/mocks/draftOrder'
import { getOrderStore, resetOrderStore } from '../orders/mocks/orderStore'
import { getMockOrderSnapshot, mockOrderService } from '../orders/services/mockOrderService'
import type { OrderDetail, OrderViewer } from '../orders/types'
import { debtService } from './services/debtService'
import { buildReceivables } from './services/receivableReadModel'
import type { PaymentInput, ReceivableQuery, ReceivableSummary } from './types'

const manager: OrderViewer = { id: 'u-manager', roles: ['MANAGER'] }

beforeEach(() => resetOrderStore())

const query = (overrides: Partial<ReceivableQuery> = {}): ReceivableQuery => ({ q: '', group: 'ALL', status: 'ALL', dueFrom: null, dueTo: null, page: 1, pageSize: 500, ...overrides })
const all = async (overrides: Partial<ReceivableQuery> = {}) => (await debtService.list(query(overrides))).items
const summaryOf = (group: 'ALL' | 'LE' | 'QUAN' = 'ALL') => debtService.summary({ group, collectedFrom: '2000-01-01', collectedTo: '2999-12-31' })
const today = todayIsoDate()
const cash = (amount: number, key: string, extra: Partial<PaymentInput> = {}): PaymentInput => ({ amount, methodCode: 'TIEN_MAT', paidAt: today, note: '', idempotencyKey: key, ...extra })
const current = (id: string): OrderDetail => getMockOrderSnapshot().find((order) => order.id === id)!

const draftFor = (customerId: string, productId = 'p-gas12-hp', quantity = 2): OrderDetail =>
  createDraftOrder(getOrderStore(), { customerId, lines: [{ productId, quantity }] })
const forOrder = (items: readonly ReceivableSummary[], orderCode: string) => items.filter((item) => item.label.includes(orderCode))

describe('công nợ dẫn xuất từ đơn hàng', () => {
  it('tổng còn nợ của mọi khoản nợ = tổng nợ của các đơn (đối chiếu với kho đơn chuẩn)', async () => {
    const items = await all()
    const fromOrders = getMockOrderSnapshot().reduce((sum, order) => sum + order.debtAmount, 0)
    expect(fromOrders).toBeGreaterThan(0)
    expect(items.reduce((sum, item) => sum + item.remaining, 0)).toBe(fromOrders)
    expect((await summaryOf()).totalOutstanding.amount).toBe(fromOrders)
  })

  it('tạo đơn nháp không sinh công nợ, kể cả khi khách không cho nợ hay quá hạn mức', async () => {
    const before = await summaryOf()
    const draft = draftFor('c-quan-hoabinh', 'p-gas45-hp', 2)
    const after = await summaryOf()
    expect(after.totalOutstanding).toEqual(before.totalOutstanding)
    expect(forOrder(await all(), draft.code)).toHaveLength(0)
    expect(current(draft.id).debtAmount).toBe(0)
  })

  it('thu 0đ khi xác nhận tiền: khách quán nợ toàn bộ số phải thu, đúng một khoản nợ theo đơn', async () => {
    const draft = draftFor('c-quan-sau')
    const before = await all()
    await mockOrderService.confirmPayment(draft.id, { amount: 0 }, manager)
    const items = forOrder(await all(), draft.code)
    expect(items).toHaveLength(1)
    const [item] = items
    expect(item).toMatchObject({ kind: 'ORDER', group: 'QUAN', totalAmount: 1_310_000, paidAmount: 0, remaining: 1_310_000 })
    expect((await all()).length).toBe(before.length + 1)
    // Bấm xác nhận lại bị từ chối nên không sinh khoản nợ thứ hai.
    await expect(mockOrderService.confirmPayment(draft.id, { amount: 0 }, manager)).rejects.toMatchObject({ code: 'PAYMENT_ALREADY_CONFIRMED' })
    expect(forOrder(await all(), draft.code)).toHaveLength(1)
  })

  it('thu một phần: nợ = tổng - đã thu, đúng một lần; hạn = ngày tạo đơn + hạn thanh toán của khách quán', async () => {
    const draft = draftFor('c-quan-hoabinh') // hạn thanh toán 7 ngày
    await mockOrderService.confirmPayment(draft.id, { amount: 500_000 }, manager)
    const detail = await debtService.get(forOrder(await all(), draft.code)[0]!.id)
    // 2 bình × 410.000đ (giá thỏa thuận của khách) + 2 vỏ × 250.000đ = 1.320.000đ
    expect(detail).toMatchObject({ totalAmount: 1_320_000, paidAmount: 500_000, remaining: 820_000 })
    expect(detail.totalAmount).toBe(current(draft.id).totalAmount)
    expect(detail.dueDate > today).toBe(true)
    expect(detail.termDays).toBe(7)
    expect(detail.orders).toHaveLength(1)
  })

  it('QUAN: mỗi đơn một khoản nợ riêng', async () => {
    const first = draftFor('c-quan-lau79')
    const second = draftFor('c-quan-lau79')
    await mockOrderService.confirmPayment(first.id, { amount: 0 }, manager)
    await mockOrderService.confirmPayment(second.id, { amount: 100_000 }, manager)
    const items = (await all({ q: 'Lẩu Nướng 79' })).filter((item) => item.remaining > 0)
    expect(items.every((item) => item.kind === 'ORDER')).toBe(true)
    expect(forOrder(items, first.code)).toHaveLength(1)
    expect(forOrder(items, second.code)).toHaveLength(1)
  })

  it('LE: các đơn nợ cùng kỳ gộp thành một khoản theo kỳ', async () => {
    const first = draftFor('c-le-thu', 'p-gas12-hp', 1)
    const second = draftFor('c-le-thu', 'p-gas12-hp', 2)
    await mockOrderService.confirmPayment(first.id, { amount: 0 }, manager)
    await mockOrderService.confirmPayment(second.id, { amount: 100_000 }, manager)
    const periods = (await all({ q: 'Lê Thị Thu' })).filter((item) => item.kind === 'PERIOD')
    expect(periods).toHaveLength(1)
    const detail = await debtService.get(periods[0]!.id)
    expect(detail.group).toBe('LE')
    expect(detail.orders.map((order) => order.orderCode).sort()).toEqual([first.code, second.code].sort())
    expect(detail.remaining).toBe(current(first.id).debtAmount + current(second.id).debtAmount)
    expect(detail.termDays).toBe(30)
  })

  it('thu nợ làm giảm đúng số dư ở khoản nợ, đơn và tổng nợ; chỉ tiền mặt', async () => {
    const draft = draftFor('c-quan-sau')
    await mockOrderService.confirmPayment(draft.id, { amount: 200_000 }, manager)
    const id = forOrder(await all(), draft.code)[0]!.id
    const totalBefore = (await summaryOf()).totalOutstanding.amount

    const detail = await debtService.recordPayment(id, cash(400_000, 'thu-1'), 'u-manager')
    expect(detail.remaining).toBe(1_310_000 - 200_000 - 400_000)
    expect(current(draft.id).debtAmount).toBe(1_310_000 - 200_000 - 400_000)
    expect(current(draft.id).paymentStatus).toBe('TRA_MOT_PHAN')
    expect((await summaryOf()).totalOutstanding.amount).toBe(totalBefore - 400_000)
    const collected = detail.payments.filter((payment) => payment.isDebtCollection)
    expect(collected).toHaveLength(1)
    expect(collected[0]).toMatchObject({ amount: 400_000, methodCode: 'TIEN_MAT', methodName: 'Tiền mặt', orderCode: draft.code })
    expect((await debtService.listPaymentMethods()).map((method) => method.code)).toEqual(['TIEN_MAT'])
    await expect(debtService.recordPayment(id, cash(1000, 'thu-ck', { methodCode: 'CHUYEN_KHOAN' }))).rejects.toMatchObject({ code: 'VALIDATION_ERROR' })
  })

  it('thử lại / bấm đúp cùng khóa không ghi trùng; không thu quá nợ; thu đủ thì tất toán', async () => {
    const draft = draftFor('c-quan-sau')
    await mockOrderService.confirmPayment(draft.id, { amount: 0 }, manager)
    const id = forOrder(await all(), draft.code)[0]!.id

    await debtService.recordPayment(id, cash(300_000, 'dup'))
    const again = await debtService.recordPayment(id, cash(300_000, 'dup'))
    expect(again.remaining).toBe(1_310_000 - 300_000)
    expect(current(draft.id).payments).toHaveLength(1)
    await expect(debtService.recordPayment(id, cash(310_000, 'dup'))).rejects.toMatchObject({ code: 'IDEMPOTENCY_KEY_REUSED' })

    await expect(debtService.recordPayment(id, cash(1_010_001, 'over'))).rejects.toMatchObject({ status: 400 })
    expect(current(draft.id).debtAmount).toBe(1_010_000)

    const paid = await debtService.recordPayment(id, cash(1_010_000, 'full'))
    expect(paid.remaining).toBe(0)
    expect(paid.status).toBe('DA_THANH_TOAN')
    expect(current(draft.id).paymentStatus).toBe('DA_THANH_TOAN')
    // Khoản đã tất toán vẫn tra cứu được (lịch sử) nhưng không còn tính vào tổng nợ.
    expect((await debtService.get(id)).payments.filter((payment) => payment.isDebtCollection)).toHaveLength(2)
    await expect(debtService.recordPayment(id, cash(1, 'after'))).rejects.toMatchObject({ code: 'RECEIVABLE_ALREADY_PAID' })
  })

  it('LE: thu nợ theo kỳ phân bổ vào đơn tạo sớm nhất trước và chống trùng khi thử lại', async () => {
    const first = draftFor('c-le-hai', 'p-gas12-hp', 1)
    const second = draftFor('c-le-hai', 'p-gas12-hp', 1)
    await mockOrderService.confirmPayment(first.id, { amount: 0 }, manager)
    await mockOrderService.confirmPayment(second.id, { amount: 0 }, manager)
    const period = (await all({ q: 'Phạm Quang Hải' })).find((item) => item.kind === 'PERIOD' && item.remaining === 2 * 685_000)!
    expect(period).toBeDefined()
    const firstDebt = current(first.id).debtAmount

    // 800.000đ: hết nợ đơn thứ nhất (685.000đ), phần còn lại (115.000đ) vào đơn thứ hai.
    const detail = await debtService.recordPayment(period.id, cash(800_000, 'ky-1'))
    expect(detail.remaining).toBe(2 * 685_000 - 800_000)
    expect(current(first.id).debtAmount).toBe(0)
    expect(current(second.id).debtAmount).toBe(firstDebt - 115_000)

    await debtService.recordPayment(period.id, cash(800_000, 'ky-1'))
    expect(current(first.id).payments).toHaveLength(1)
    expect(current(second.id).payments).toHaveLength(1)
    expect((await debtService.get(period.id)).remaining).toBe(2 * 685_000 - 800_000)
  })

  it('đơn bị hủy không còn là công nợ; đơn hoàn thành vẫn thu nợ được và nợ khớp mọi nơi', async () => {
    const draft = draftFor('c-quan-coba')
    await mockOrderService.confirmPayment(draft.id, { amount: 0 }, manager)
    const before = await all()
    await mockOrderService.cancel(draft.id, { reason: '' }, manager)
    expect(forOrder(await all(), draft.code)).toHaveLength(0)
    expect((await all()).length).toBe(before.length - 1)

    const completedWithDebt = getMockOrderSnapshot().find((order) => order.status === 'HOAN_THANH' && order.debtAmount > 0 && order.customer.group === 'QUAN')!
    const item = forOrder(await all(), completedWithDebt.code)[0]!
    const detail = await debtService.recordPayment(item.id, cash(1000, 'hoan-thanh'))
    expect(current(completedWithDebt.id).status).toBe('HOAN_THANH')
    expect(detail.remaining).toBe(item.remaining - 1000)
  })
})

describe('mốc hạn nợ và kỳ thu nợ là ngày tạo đơn', () => {
  it('QUAN: hạn = ngày tạo đơn + hạn thanh toán, dù quản lý xác nhận tiền muộn hơn nhiều', () => {
    const store = getOrderStore()
    const quan = store.customers.find((customer) => customer.id === 'c-quan-sau')! // hạn 15 ngày
    const order: OrderDetail = {
      ...store.orders.find((item) => item.status === 'HOAN_THANH' && item.customer.group === 'QUAN')!,
      id: 'x-q', code: 'Q1', customer: { id: quan.id, name: quan.name, phone: quan.phone, group: 'QUAN' },
      createdAt: '2026-12-01T03:00:00.000Z', paymentConfirmedAt: '2026-12-10T03:00:00.000Z', totalAmount: 500_000, paidAmount: 0, debtAmount: 500_000, payments: [],
    }
    const [item] = buildReceivables({ orders: [order], customers: store.customers }, '2026-12-18')
    expect(item).toMatchObject({ kind: 'ORDER', dueDate: '2026-12-16', status: 'QUA_HAN', earliestOrderDate: '2026-12-01' })
  })
})

describe('gom kỳ thu nợ của khách lẻ (hàm thuần)', () => {
  const store = () => getOrderStore()
  const base = () => store().orders.find((order) => order.customer.group === 'LE' && order.status === 'HOAN_THANH' && order.debtAmount === 0)!
  const debtOrder = (code: string, createdAt: string, debt: number, total = debt): OrderDetail => ({
    // Ngày tạo đơn = `createdAt`; xác nhận tiền diễn ra 5 ngày sau và KHÔNG được dùng làm mốc hạn/kỳ.
    ...base(), id: `x-${code}`, code, createdAt, paymentConfirmedAt: new Date(Date.parse(createdAt) + 5 * 86_400_000).toISOString(), totalAmount: total, paidAmount: total - debt, debtAmount: debt,
    payments: [], customer: { ...base().customer, id: 'c-le-mai', name: 'Lê Thị Mai' },
  })

  it('đơn trong cùng kỳ gộp lại; đơn sau khi hết kỳ mở kỳ mới (kỳ 15 ngày của khách)', () => {
    const orders = [
      debtOrder('A', '2026-12-01T03:00:00.000Z', 100_000),
      debtOrder('B', '2026-12-10T03:00:00.000Z', 200_000),
      debtOrder('C', '2026-12-16T03:00:00.000Z', 300_000), // tạo đúng ngày kết thúc kỳ 1 (01/12 + 15 ngày): sang kỳ mới
    ]
    const periods = buildReceivables({ orders, customers: store().customers }, '2026-12-18')
    expect(periods).toHaveLength(2)
    const [later, first] = [...periods].sort((a, b) => b.dueDate.localeCompare(a.dueDate))
    expect(first).toMatchObject({ kind: 'PERIOD', periodStart: '2026-12-01', dueDate: '2026-12-16', remaining: 300_000, orderCount: 2, status: 'QUA_HAN', label: 'Kỳ 01/12 – 16/12' })
    expect(later).toMatchObject({ periodStart: '2026-12-16', dueDate: '2026-12-31', remaining: 300_000, orderCount: 1, status: 'CHUA_DEN_HAN' })
    expect(first!.allocationOrderIds).toEqual(['x-A', 'x-B'])
  })

  it('ngày xác nhận tiền không ảnh hưởng việc gom kỳ: chỉ ngày tạo đơn quyết định', () => {
    const orders = [debtOrder('A', '2026-12-01T03:00:00.000Z', 100_000), debtOrder('B', '2026-12-14T03:00:00.000Z', 100_000)]
    // A xác nhận tiền ngày 06/12, B ngày 19/12 (sau hết kỳ 15 ngày của A) nhưng B được TẠO ngày 14/12 nên vẫn cùng kỳ với A.
    const result = buildReceivables({ orders, customers: getOrderStore().customers }, '2026-12-18')
    expect(result).toHaveLength(1)
    expect(result[0]).toMatchObject({ periodStart: '2026-12-01', dueDate: '2026-12-16', orderCount: 2 })
  })

  it('khách LE chưa cấu hình kỳ thu nợ dùng mặc định 30 ngày; đơn hủy và đơn chưa xác nhận tiền không vào kỳ', () => {
    const customers = store().customers.map((customer) => (customer.id === 'c-le-mai' ? { ...customer, debtPeriodDays: undefined } : customer))
    const orders = [
      debtOrder('A', '2026-12-01T03:00:00.000Z', 100_000),
      { ...debtOrder('B', '2026-12-02T03:00:00.000Z', 50_000), status: 'HUY' as const },
      { ...debtOrder('C', '2026-12-03T03:00:00.000Z', 70_000), paymentConfirmedAt: null },
    ]
    const result = buildReceivables({ orders, customers }, '2026-12-18')
    expect(result).toHaveLength(1)
    expect(result[0]).toMatchObject({ dueDate: '2026-12-31', termDays: 30, orderCount: 1, remaining: 100_000 })
  })
})
