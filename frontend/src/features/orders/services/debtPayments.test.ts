import { beforeEach, describe, expect, it } from 'vitest'
import { MOCK_STAFF } from '../../../shared/mocks/mockDirectory'
import { createDraftOrder } from '../mocks/draftOrder'
import { getOrderStore, resetOrderStore } from '../mocks/orderStore'
import type { OrderDetail, OrderViewer } from '../types'
import { debtPaymentId, isDebtPayment, recordDebtPayment } from './debtPayments'
import { getMockOrderSnapshot, mockOrderService } from './mockOrderService'

const manager: OrderViewer = { id: 'u-manager', roles: ['MANAGER'] }
const staff = MOCK_STAFF.manager
const NOW = new Date().toISOString()

beforeEach(() => resetOrderStore())

const current = (id: string): OrderDetail => getMockOrderSnapshot().find((order) => order.id === id)!
const pay = (orderId: string, amount: number, key = 'k1', overrides: Partial<Parameters<typeof recordDebtPayment>[0]> = {}) =>
  recordDebtPayment({ orderId, amount, paidAt: NOW, idempotencyKey: key, receivedBy: staff, ...overrides })

/** Đơn nháp 2 bình 12kg của khách quán, quản lý xác nhận thu `collected` thì phần còn lại là nợ. */
async function debtOrder(collected: number): Promise<OrderDetail> {
  const draft = createDraftOrder(getOrderStore(), { customerId: 'c-quan-sau', lines: [{ productId: 'p-gas12-hp', quantity: 2 }] })
  return mockOrderService.confirmPayment(draft.id, { amount: collected }, manager)
}

describe('thu nợ sau xác nhận tiền', () => {
  it('giảm đúng số còn nợ, tăng đã thu, cập nhật trạng thái thanh toán, chỉ ghi tiền mặt và có sự kiện', async () => {
    const order = await debtOrder(300_000)
    expect(order.debtAmount).toBe(order.totalAmount - 300_000)
    const before = order.debtAmount

    const result = pay(order.id, 400_000)
    expect(result.replayed).toBe(false)
    expect(result.payment.method).toBe('Tiền mặt')
    expect(isDebtPayment(result.payment)).toBe(true)
    const after = current(order.id)
    expect(after.debtAmount).toBe(before - 400_000)
    expect(after.paidAmount).toBe(300_000 + 400_000)
    expect(after.paymentStatus).toBe('TRA_MOT_PHAN')
    expect(after.payments).toHaveLength(2)
    expect(after.events.at(-1)?.type).toBe('THANH_TOAN')
    expect(after.status).toBe('NHAP')
    expect(after.invoice).toBeNull()
  })

  it('thu đủ thì nợ về 0, đã thanh toán, và không thu thêm được nữa', async () => {
    const order = await debtOrder(0)
    pay(order.id, order.debtAmount)
    const after = current(order.id)
    expect(after.debtAmount).toBe(0)
    expect(after.paymentStatus).toBe('DA_THANH_TOAN')
    expect(() => pay(order.id, 1, 'k2')).toThrowError(expect.objectContaining({ status: 409, code: 'ORDER_HAS_NO_DEBT' }))
  })

  it('chống trùng: cùng khóa + cùng số tiền (bấm đúp/thử lại) chỉ ghi một lần', async () => {
    const order = await debtOrder(0)
    const first = pay(order.id, 200_000, 'retry-1')
    const second = pay(order.id, 200_000, 'retry-1')
    expect(second.replayed).toBe(true)
    expect(second.payment.id).toBe(first.payment.id)
    const after = current(order.id)
    expect(after.payments.filter(isDebtPayment)).toHaveLength(1)
    expect(after.paidAmount).toBe(200_000)
    expect(after.debtAmount).toBe(order.totalAmount - 200_000)
    expect(after.events.filter((item) => item.description.startsWith('Thu nợ'))).toHaveLength(1)
  })

  it('cùng khóa nhưng khác số tiền bị từ chối, không ghi gì', async () => {
    const order = await debtOrder(0)
    pay(order.id, 200_000, 'same')
    expect(() => pay(order.id, 300_000, 'same')).toThrowError(expect.objectContaining({ code: 'IDEMPOTENCY_KEY_REUSED' }))
    expect(current(order.id).paidAmount).toBe(200_000)
  })

  it('khóa khác thì là lần thu khác (thu một phần nhiều lần)', async () => {
    const order = await debtOrder(0)
    pay(order.id, 100_000, 'a')
    pay(order.id, 100_000, 'b')
    expect(current(order.id).paidAmount).toBe(200_000)
    expect(debtPaymentId(order.id, 'a')).not.toBe(debtPaymentId(order.id, 'b'))
  })

  it('không thu quá số còn nợ, số không nguyên, số ≤ 0: từ chối và đơn giữ nguyên', async () => {
    const order = await debtOrder(100_000)
    const snapshot = JSON.stringify(current(order.id))
    expect(() => pay(order.id, order.debtAmount + 1, 'x1')).toThrowError(expect.objectContaining({ status: 400 }))
    expect(() => pay(order.id, 0, 'x2')).toThrowError(expect.objectContaining({ status: 400 }))
    expect(() => pay(order.id, -5, 'x3')).toThrowError(expect.objectContaining({ status: 400 }))
    expect(() => pay(order.id, 1000.5, 'x4')).toThrowError(expect.objectContaining({ status: 400 }))
    expect(() => pay(order.id, 1000, '  ')).toThrowError(expect.objectContaining({ status: 400 }))
    expect(JSON.stringify(current(order.id))).toBe(snapshot)
  })

  it('đơn nháp chưa xác nhận tiền chưa có nợ nên không thu nợ được; đơn hủy cũng không', async () => {
    const draft = createDraftOrder(getOrderStore(), { customerId: 'c-quan-sau', lines: [{ productId: 'p-gas12-hp', quantity: 1 }] })
    expect(() => pay(draft.id, 1000)).toThrowError(expect.objectContaining({ code: 'PAYMENT_NOT_CONFIRMED' }))
    const confirmed = await mockOrderService.confirmPayment(draft.id, { amount: 0 }, manager)
    await mockOrderService.cancel(confirmed.id, { reason: '' }, manager)
    expect(() => pay(draft.id, 1000, 'k9')).toThrowError(expect.objectContaining({ code: 'ORDER_CANCELLED' }))
  })

  it('thu được cả đơn đã hoàn thành và không đổi hóa đơn/trạng thái', () => {
    const completedWithDebt = getMockOrderSnapshot().find((order) => order.status === 'HOAN_THANH' && order.debtAmount > 0)!
    const invoice = completedWithDebt.invoice
    const before = completedWithDebt.debtAmount
    pay(completedWithDebt.id, 1000)
    const after = current(completedWithDebt.id)
    expect(after.debtAmount).toBe(before - 1000)
    expect(after.status).toBe('HOAN_THANH')
    expect(after.invoice).toEqual(invoice)
  })

  it('đơn không tồn tại → 404', () => {
    expect(() => pay('ord-khong-co', 1000)).toThrowError(expect.objectContaining({ status: 404 }))
  })

  it('đặt lại kho mock thì bộ nhớ chống trùng cũng được đặt lại', async () => {
    const draft = await debtOrder(0)
    pay(draft.id, 1000, 'same-key')
    resetOrderStore()
    expect(getOrderStore().orders.some((order) => order.id === draft.id && order.payments.some(isDebtPayment))).toBe(false)
  })
})
