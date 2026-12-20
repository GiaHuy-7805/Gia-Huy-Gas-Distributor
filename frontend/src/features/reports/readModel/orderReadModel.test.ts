import { beforeEach, describe, expect, it } from 'vitest'
import { getOrderStore, resetOrderStore } from '../../orders/mocks/orderStore'
import { borrowedShellsOf, cancelledDayOf, completedAtOf, completedOrdersOf, debtRecordsOf, dueDateOf, revenueOf, totalDebtOf } from './orderReadModel'

beforeEach(() => resetOrderStore())

const orders = () => getOrderStore().orders

describe('doanh thu', () => {
  it('chỉ đơn HOAN_THANH có doanh thu, bằng đúng tiền hàng; nháp và hủy là 0', () => {
    for (const order of orders()) {
      expect(revenueOf(order)).toBe(order.status === 'HOAN_THANH' ? order.goodsAmount : 0)
    }
    expect(orders().some((order) => order.status === 'NHAP')).toBe(true)
    expect(orders().some((order) => order.status === 'HUY')).toBe(true)
  })

  it('đơn hoàn thành đã hủy sau đó không được tính là hoàn thành dù còn hóa đơn', () => {
    const cancelledAfterDone = orders().filter((order) => order.status === 'HUY' && order.cancellation?.cancelledFrom === 'HOAN_THANH')
    expect(cancelledAfterDone.length).toBeGreaterThan(0)
    const completedIds = new Set(completedOrdersOf(orders()).map((entry) => entry.order.id))
    for (const order of cancelledAfterDone) {
      expect(order.invoice).not.toBeNull()
      expect(completedIds.has(order.id)).toBe(false)
      expect(completedAtOf(order)).toBeNull()
      expect(cancelledDayOf(order)).not.toBeNull()
    }
  })

  it('doanh thu không phụ thuộc số đã thu: đơn còn nợ vẫn tính đủ tiền hàng', () => {
    const indebted = orders().find((order) => order.status === 'HOAN_THANH' && order.debtAmount > 0)
    expect(indebted).toBeDefined()
    expect(revenueOf(indebted!)).toBe(indebted!.goodsAmount)
    expect(revenueOf(indebted!)).toBeGreaterThan(indebted!.paidAmount - indebted!.shellChargeAmount)
  })

  it('mốc hoàn thành lấy từ sự kiện HOAN_THANH của đơn', () => {
    const done = orders().find((order) => order.status === 'HOAN_THANH')!
    expect(completedAtOf(done)).toBe([...done.events].reverse().find((event) => event.type === 'HOAN_THANH')?.at)
  })
})

describe('công nợ', () => {
  it('tổng nợ bằng tổng debtAmount của đơn chưa hủy; mỗi đơn còn nợ đúng một khoản', () => {
    const records = debtRecordsOf(orders())
    const expected = orders().filter((order) => order.status !== 'HUY').reduce((sum, order) => sum + order.debtAmount, 0)
    expect(expected).toBeGreaterThan(0)
    expect(totalDebtOf(records)).toBe(expected)
    expect(new Set(records.map((record) => record.orderId)).size).toBe(records.length)
    expect(records.every((record) => record.amount > 0)).toBe(true)
  })

  it('đơn nháp chưa xác nhận tiền và đơn hủy không có nợ', () => {
    const ids = new Set(debtRecordsOf(orders()).map((record) => record.orderId))
    for (const order of orders()) {
      if (order.status === 'HUY') expect(ids.has(order.id)).toBe(false)
      if (order.status === 'NHAP' && !order.paymentConfirmedAt) expect(ids.has(order.id)).toBe(false)
    }
  })

  it('khách quán: hạn là debtDueDate của đơn; khách lẻ: hạn theo kỳ thu nợ, không tạo hay đổi số tiền nợ', () => {
    for (const record of debtRecordsOf(orders())) {
      const order = orders().find((item) => item.id === record.orderId)!
      expect(record.amount).toBe(order.debtAmount)
      expect(record.dueDate).toBe(dueDateOf(order))
      if (order.customer.group === 'QUAN') expect(record.dueDate).not.toBeNull()
    }
  })
})

describe('vỏ đang mượn', () => {
  it('bằng số mượn trừ số đã trả của các đơn chưa hủy, gộp theo khách', () => {
    const expected = orders()
      .filter((order) => order.status !== 'HUY' && order.shell)
      .reduce((sum, order) => sum + Math.max(0, order.shell!.borrowedQuantity - (order.shell!.returnedQuantity ?? 0)), 0)
    const records = borrowedShellsOf(orders())
    expect(expected).toBeGreaterThan(0)
    expect(records.reduce((sum, record) => sum + record.shellCount, 0)).toBe(expected)
    expect(new Set(records.map((record) => record.customerId)).size).toBe(records.length)
  })

  it('khách đã trả đủ vỏ thì không còn trong danh sách', () => {
    const store = getOrderStore()
    const borrowing = store.orders.find((order) => order.status !== 'HUY' && order.shell && order.shell.borrowedQuantity > 0)!
    const customerId = borrowing.customer.id
    for (const order of store.orders) {
      if (order.customer.id === customerId && order.shell && order.status !== 'HUY') order.shell = { ...order.shell, returnedQuantity: order.shell.borrowedQuantity }
    }
    expect(borrowedShellsOf(store.orders).some((record) => record.customerId === customerId)).toBe(false)
  })
})
