import { beforeEach, describe, expect, it } from 'vitest'
import { createDraftOrder } from '../mocks/draftOrder'
import { getOrderStore, resetOrderStore } from '../mocks/orderStore'
import { orderService } from './orderService'
import { getMockOrderSnapshot, mockOrderService } from './mockOrderService'
import type { OrderViewer } from '../types'

const manager: OrderViewer = { id: 'u-manager', roles: ['MANAGER'] }
const staffLegacy: OrderViewer = { id: 'u-staff1', roles: ['STAFF'] }

beforeEach(() => resetOrderStore())

const draftFor = (customerId: string, productId = 'p-gas12-hp', quantity = 2) =>
  createDraftOrder(getOrderStore(), { customerId, lines: [{ productId, quantity }], shipperId: null })

describe('kho mock đơn hàng gộp', () => {
  it('khách, sản phẩm và người giao ở Tạo đơn là cùng danh sách với Danh sách đơn', async () => {
    const store = getOrderStore()
    const customerIds = new Set(store.customers.map((c) => c.id))
    const productNames = new Set(store.products.map((p) => p.name))
    const shipperIds = new Set(store.shippers.map((s) => s.id))
    for (const order of getMockOrderSnapshot()) {
      expect(customerIds.has(order.customer.id)).toBe(true)
      for (const line of order.lines) expect(productNames.has(line.productName)).toBe(true)
      if (order.shipper) expect(shipperIds.has(order.shipper.id)).toBe(true)
    }
    const found = await orderService.searchCustomers('Hoa')
    expect(found.some((c) => c.id === 'c-le-hoa')).toBe(true)
  })

  it('đơn vừa tạo ở màn Tạo đơn hiện ngay trong Danh sách đơn dưới dạng đơn nháp chưa thanh toán', async () => {
    const result = await orderService.submitOrder({
      customerId: 'c-quan-sau', deliveryMode: 'DELIVERY', shipperId: 'u-ship-tai',
      lines: [{ productId: 'p-gas12-hp', quantity: 2, containerSituation: 'V1', customerContainer: null, note: '' }],
      payment: null, creditApproval: null,
    })
    const detail = getMockOrderSnapshot().find((order) => order.code === result.orderCode)
    expect(detail?.status).toBe('NHAP')
    expect(detail?.paymentStatus).toBe('CHUA_THANH_TOAN')
    expect(detail?.debtAmount).toBe(0)
    expect(detail?.shellStatus).toBe('CHUA_XAC_NHAN')
    // 2 bình × 405.000đ (giá thỏa thuận) + 2 vỏ × 250.000đ
    expect(detail?.totalAmount).toBe(2 * 405_000 + 2 * 250_000)
    expect(detail?.shipper?.id).toBe('u-ship-tai')
    const list = await mockOrderService.list({ q: result.orderCode, dateFrom: '', dateTo: '', sellerId: '', shipperId: '', status: '', paymentStatus: '', shellStatus: '', sortBy: 'createdAt', sortDir: 'desc', page: 1, pageSize: 20 }, manager)
    expect(list.total).toBe(1)
  })

  it('đơn có vỏ luôn tính sẵn tiền gas + tiền vỏ; hàng không vỏ thì không có phần vỏ', () => {
    const withShell = draftFor('c-le-hoa')
    expect(withShell.shellChargeAmount).toBe(500_000)
    expect(withShell.totalAmount).toBe(2 * 435_000 + 500_000)
    const noShell = draftFor('c-le-hoa', 'p-gao-st25', 2)
    expect(noShell.shell).toBeNull()
    expect(noShell.shellStatus).toBeNull()
    expect(noShell.totalAmount).toBe(2 * 120_000)
  })
})

describe('quy trình sau khi giao', () => {
  it('đã thu vỏ → bỏ tiền vỏ; xác nhận một phần → phần còn lại thành nợ; hoàn thành → hóa đơn chính thức', async () => {
    const order = draftFor('c-quan-sau')
    const afterShell = await mockOrderService.confirmShell(order.id, { status: 'DA_THU' }, manager)
    expect(afterShell.totalAmount).toBe(2 * 405_000)
    expect(afterShell.shellStatus).toBe('DA_THU')

    const afterPay = await mockOrderService.confirmPayment(order.id, { amount: 500_000 }, manager)
    expect(afterPay.paymentStatus).toBe('TRA_MOT_PHAN')
    expect(afterPay.debtAmount).toBe(310_000)
    expect(afterPay.debtDueDate).not.toBeNull() // khách quán: hạn theo từng đơn

    const done = await mockOrderService.complete(order.id, manager)
    expect(done.status).toBe('HOAN_THANH')
    expect(done.invoice?.number).toMatch(/^HD-/)
  })

  it('xác nhận 0đ thì khách nợ toàn bộ; khách lẻ không có hạn theo đơn mà gộp theo kỳ', async () => {
    const order = draftFor('c-le-hoa')
    await mockOrderService.confirmShell(order.id, { status: 'DA_THU' }, manager)
    const confirmed = await mockOrderService.confirmPayment(order.id, { amount: 0 }, manager)
    expect(confirmed.debtAmount).toBe(confirmed.totalAmount)
    expect(confirmed.paymentStatus).toBe('CHUA_THANH_TOAN')
    expect(confirmed.payments).toHaveLength(0)
    expect(confirmed.debtDueDate).toBeNull()
    expect(confirmed.debtPeriodDays).toBe(30)
  })

  it('thu vỏ mới: khác hãng bình 12kg trừ 100.000đ vào đơn', async () => {
    const order = draftFor('c-le-hoa', 'p-gas12-hp', 1)
    const updated = await mockOrderService.confirmShell(order.id, { status: 'THU_VO_MOI', buybacks: [{ size: 'NHO', condition: 'KHAC_HANG', quantity: 1 }] }, manager)
    expect(updated.totalAmount).toBe(435_000 + 250_000 - 100_000)
    expect(updated.shellAdjustments[0]?.amount).toBe(-100_000)
  })

  it('chỉ khách quán được mượn vỏ, khách lẻ thì không', async () => {
    const retail = draftFor('c-le-hoa')
    await expect(mockOrderService.confirmShell(retail.id, { status: 'MUON_VO' }, manager)).rejects.toMatchObject({ code: 'SHELL_BORROW_NOT_ALLOWED' })
    const shop = draftFor('c-quan-sau')
    const ok = await mockOrderService.confirmShell(shop.id, { status: 'MUON_VO' }, manager)
    expect(ok.shellStatus).toBe('MUON_VO')
  })

  it('không hoàn thành được khi chưa xác nhận vỏ hoặc tiền; không xác nhận tiền trước vỏ', async () => {
    const order = draftFor('c-quan-sau')
    await expect(mockOrderService.confirmPayment(order.id, { amount: 0 }, manager)).rejects.toMatchObject({ code: 'SHELL_NOT_CONFIRMED' })
    await expect(mockOrderService.complete(order.id, manager)).rejects.toMatchObject({ code: 'SHELL_NOT_CONFIRMED' })
    await mockOrderService.confirmShell(order.id, { status: 'DA_THU' }, manager)
    await expect(mockOrderService.complete(order.id, manager)).rejects.toMatchObject({ code: 'PAYMENT_NOT_CONFIRMED' })
  })

  it('đã xác nhận tiền thì không đổi vỏ được nữa; số tiền không vượt tổng đơn', async () => {
    const order = draftFor('c-quan-sau')
    await mockOrderService.confirmShell(order.id, { status: 'DA_THU' }, manager)
    await expect(mockOrderService.confirmPayment(order.id, { amount: 99_999_999 }, manager)).rejects.toMatchObject({ code: 'VALIDATION_ERROR' })
    await mockOrderService.confirmPayment(order.id, { amount: 0 }, manager)
    await expect(mockOrderService.confirmShell(order.id, { status: 'MUON_VO' }, manager)).rejects.toMatchObject({ code: 'PAYMENT_ALREADY_CONFIRMED' })
  })

  it('gán người giao chỉ với người đang làm; người đã nghỉ bị từ chối; nhân viên cũ không thao tác được', async () => {
    const order = draftFor('c-le-hoa')
    const assigned = await mockOrderService.assignShipper(order.id, { shipperId: 'u-ship-khoa' }, manager)
    expect(assigned.shipper?.fullName).toBe('Võ Minh Khoa')
    expect(assigned.fulfillment).toBe('GIAO_TAN_NOI')
    await expect(mockOrderService.assignShipper(order.id, { shipperId: 'u-ship-loc' }, manager)).rejects.toMatchObject({ code: 'VALIDATION_ERROR' })
    await expect(mockOrderService.confirmShell(order.id, { status: 'DA_THU' }, staffLegacy)).rejects.toMatchObject({ status: 403 })
  })

  it('lọc danh sách theo trạng thái vỏ', async () => {
    const base = { q: '', dateFrom: '', dateTo: '', sellerId: '', shipperId: '', status: '' as const, paymentStatus: '' as const, sortBy: 'createdAt' as const, sortDir: 'desc' as const, page: 1, pageSize: 50 }
    const borrowed = await mockOrderService.list({ ...base, shellStatus: 'MUON_VO' }, manager)
    expect(borrowed.total).toBeGreaterThan(0)
    expect(borrowed.items.every((item) => item.shellStatus === 'MUON_VO' && item.customer.group === 'QUAN')).toBe(true)
  })

  it('số liệu đơn mẫu nhất quán: tổng = hàng + vỏ + điều chỉnh, nợ chỉ có sau khi xác nhận tiền', () => {
    for (const order of getMockOrderSnapshot()) {
      const adjustments = order.shellAdjustments.reduce((sum, item) => sum + item.amount, 0)
      expect(order.totalAmount).toBe(Math.max(0, order.goodsAmount + order.shellChargeAmount + adjustments))
      if (!order.paymentConfirmedAt || order.status === 'HUY') expect(order.debtAmount).toBe(0)
      else expect(order.debtAmount).toBe(Math.max(0, order.totalAmount - order.paidAmount))
      if (order.status === 'HOAN_THANH') {
        expect(order.paymentConfirmedAt).not.toBeNull()
        expect(order.shell?.status).not.toBe('CHUA_XAC_NHAN')
      }
      if (order.shell?.status === 'MUON_VO') expect(order.customer.group).toBe('QUAN')
    }
  })
})
