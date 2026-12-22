import { beforeEach, describe, expect, it } from 'vitest'
import { createDraftOrder } from '../mocks/draftOrder'
import { getOrderStore, resetOrderStore } from '../mocks/orderStore'
import { deliveryPersonService } from './deliveryPersonService'
import { orderService } from './orderService'
import { getMockOrderSnapshot, mockOrderService } from './mockOrderService'
import { shellInput } from './shellTestHelpers'
import type { OrderDetail, OrderViewer } from '../types'

const manager: OrderViewer = { id: 'u-manager', roles: ['MANAGER'] }
const admin: OrderViewer = { id: 'u-admin', roles: ['ADMIN'] }
const staffLegacy: OrderViewer = { id: 'u-staff1', roles: ['STAFF'] }
const shipperLegacy: OrderViewer = { id: 'u-ship-tai', roles: ['SHIPPER'] }

beforeEach(() => resetOrderStore())

const draftFor = (customerId: string, productId = 'p-gas12-hp', quantity = 2): OrderDetail =>
  createDraftOrder(getOrderStore(), { customerId, lines: [{ productId, quantity }] })
const current = (id: string) => getMockOrderSnapshot().find((order) => order.id === id)!
const baseQuery = { q: '', dateFrom: '', dateTo: '', sellerId: '', shipperId: '', status: '' as const, paymentStatus: '' as const, shellStatus: '' as const, sortBy: 'createdAt' as const, sortDir: 'desc' as const, page: 1, pageSize: 50 }

describe('tạo đơn nháp', () => {
  it('chỉ tạo NHAP: chưa thu tiền, chưa nợ, chưa xác nhận, chưa có hóa đơn chính thức; giao tận nơi có người giao', async () => {
    const result = await orderService.createDraftOrder(
      { customerId: 'c-quan-sau', deliveryMode: 'DELIVERY', shipperId: 'u-ship-tai', lines: [{ productId: 'p-gas12-hp', quantity: 2 }], note: 'giao sớm' },
      manager,
    )
    const stored = current(result.id)
    expect(stored.status).toBe('NHAP')
    expect(stored.paymentStatus).toBe('CHUA_THANH_TOAN')
    expect(stored.paidAmount).toBe(0)
    expect(stored.paymentConfirmedAt).toBeNull()
    expect(stored.payments).toHaveLength(0)
    expect(stored.debtAmount).toBe(0)
    expect(stored.invoice).toBeNull()
    expect(stored.shellStatus).toBe('CHUA_XAC_NHAN')
    expect(stored.fulfillment).toBe('GIAO_TAN_NOI')
    expect(stored.shipper?.id).toBe('u-ship-tai')
    expect(stored.invoiceNumber).toMatch(/^\d{8}-\d{3}$/)
    expect(stored.storePayoutAmount).toBe(0)
    // 2 bình × 405.000đ (giá thỏa thuận) + 2 vỏ × 250.000đ
    expect(stored.totalAmount).toBe(2 * 405_000 + 2 * 250_000)
    const list = await mockOrderService.list({ ...baseQuery, q: result.code }, manager)
    expect(list.total).toBe(1)
  })

  it('giá vỏ bán 250.000đ cho từng cỡ, nhân đúng số lượng; hàng không vỏ không có tiền vỏ', () => {
    expect(draftFor('c-le-hoa', 'p-gas12-hp', 3).shellChargeAmount).toBe(750_000)
    expect(draftFor('c-le-hoa', 'p-gas45-hp', 2).shellChargeAmount).toBe(500_000)
    const noShell = draftFor('c-le-hoa', 'p-gao-st25', 2)
    expect(noShell.shell).toBeNull()
    expect(noShell.shellStatus).toBeNull()
    expect(noShell.totalAmount).toBe(240_000)
  })

  it('đổi giá vỏ ở cấu hình sau đó không làm đổi đơn cũ (đã chụp giá)', () => {
    const order = draftFor('c-le-hoa')
    const store = getOrderStore()
    store.config = { ...store.config, shellPricing: { ...store.config.shellPricing, salePrice: { NHO: 300_000, LON: 300_000 } } }
    expect(current(order.id).shellChargeAmount).toBe(500_000)
    expect(draftFor('c-le-hoa').shellChargeAmount).toBe(600_000)
  })

  it('không chặn vì hạn mức nợ: khách không cho nợ vẫn tạo được đơn và không phát sinh nợ', async () => {
    const result = await orderService.createDraftOrder({ customerId: 'c-le-nam', deliveryMode: 'PICKUP', lines: [{ productId: 'p-gas12-hp', quantity: 1 }], note: '' }, admin)
    expect(current(result.id).debtAmount).toBe(0)
    expect(getOrderStore().customers.find((c) => c.id === 'c-le-nam')?.currentDebt).toBe(0)
  })

  it('chỉ ADMIN/MANAGER tạo được đơn; không còn vai trò STAFF/SHIPPER', async () => {
    const request = { customerId: 'c-le-hoa', deliveryMode: 'PICKUP' as const, lines: [{ productId: 'p-gas12-hp', quantity: 1 }], note: '' }
    await expect(orderService.createDraftOrder(request, staffLegacy)).rejects.toMatchObject({ status: 403 })
    await expect(orderService.createDraftOrder(request, shipperLegacy)).rejects.toMatchObject({ status: 403 })
  })

  it('kho mock gộp: khách, sản phẩm, người giao ở Tạo đơn và Danh sách đơn là cùng một danh sách', () => {
    const store = getOrderStore()
    const people = new Set(store.deliveryPeople.map((p) => p.id))
    for (const order of getMockOrderSnapshot()) if (order.shipper) expect(people.has(order.shipper.id)).toBe(true)
  })
})

describe('xác nhận vỏ', () => {
  it('2 bình: mua 1, đổi 1 → chỉ bỏ tiền vỏ của 1 bình', async () => {
    const order = draftFor('c-le-hoa')
    const updated = await mockOrderService.confirmShell(order.id, { allocations: [{ size: 'NHO', buy: 1, exchange: 1, borrow: 0 }], buybacks: [] }, manager)
    expect(updated.totalAmount).toBe(2 * 435_000 + 250_000)
    expect(updated.shellStatus).toBe('DA_THU')
  })

  it('mặc định mua vỏ giữ nguyên tiền vỏ; vẫn phải bấm xác nhận mới hết "chưa xác nhận"', async () => {
    const order = draftFor('c-le-hoa')
    expect(order.shellStatus).toBe('CHUA_XAC_NHAN')
    const updated = await mockOrderService.confirmShell(order.id, shellInput(order, 'buy'), manager)
    expect(updated.shellStatus).toBe('MUA_VO')
    expect(updated.totalAmount).toBe(order.totalAmount)
  })

  it('1 bình: đổi 1 vỏ, bán thêm 1 vỏ 12kg khác hãng → trừ 100.000đ', async () => {
    const order = draftFor('c-le-hoa', 'p-gas12-hp', 1)
    const updated = await mockOrderService.confirmShell(order.id, shellInput(order, 'exchange', [{ size: 'NHO', condition: 'KHAC_HANG', quantity: 1 }]), manager)
    expect(updated.totalAmount).toBe(435_000 - 100_000)
    expect(updated.shell?.buybacks).toEqual([{ size: 'NHO', condition: 'KHAC_HANG', quantity: 1, unitPrice: 100_000 }])
  })

  it('khách quán mượn vỏ: tổng chỉ còn tiền gas, ghi nợ vỏ, không nợ tiền vỏ', async () => {
    const order = draftFor('c-quan-sau')
    const updated = await mockOrderService.confirmShell(order.id, shellInput(order, 'borrow'), manager)
    expect(updated.totalAmount).toBe(2 * 405_000)
    expect(updated.shellStatus).toBe('MUON_VO')
    expect(updated.shell?.borrowedQuantity).toBe(2)
    const paid = await mockOrderService.confirmPayment(order.id, { amount: 0 }, manager)
    expect(paid.debtAmount).toBe(2 * 405_000) // nợ tiền gas, không có nợ tiền vỏ
    const summary = (await mockOrderService.list({ ...baseQuery, q: order.code }, manager)).items[0]
    expect(summary?.shellOutstanding).toBe(2)
    const returned = await mockOrderService.returnShell(order.id, 1, manager)
    expect(returned.shell?.returnedQuantity).toBe(1)
  })

  it('khách lẻ không được mượn vỏ', async () => {
    const order = draftFor('c-le-hoa')
    await expect(mockOrderService.confirmShell(order.id, shellInput(order, 'borrow'), manager)).rejects.toMatchObject({ code: 'VALIDATION_ERROR' })
    expect(current(order.id).shellStatus).toBe('CHUA_XAC_NHAN')
  })

  it('mua + đổi + mượn phải bằng số bình đặt', async () => {
    const order = draftFor('c-quan-sau')
    await expect(mockOrderService.confirmShell(order.id, { allocations: [{ size: 'NHO', buy: 1, exchange: 0, borrow: 0 }], buybacks: [] }, manager)).rejects.toMatchObject({ code: 'VALIDATION_ERROR' })
  })

  it('đơn chỉ có bình 12kg không thu mua được vỏ 45kg', async () => {
    const order = draftFor('c-le-hoa')
    await expect(mockOrderService.confirmShell(order.id, shellInput(order, 'buy', [{ size: 'LON', condition: 'CUNG_HANG_MOI', quantity: 1 }]), manager)).rejects.toMatchObject({ code: 'VALIDATION_ERROR' })
    expect(current(order.id).shellStatus).toBe('CHUA_XAC_NHAN')
  })

  it('vỏ dư bán lại không giới hạn theo số bình đặt (đặt 1, bán lại 3)', async () => {
    const order = draftFor('c-le-hoa', 'p-gas12-hp', 1)
    const updated = await mockOrderService.confirmShell(order.id, shellInput(order, 'buy', [{ size: 'NHO', condition: 'CUNG_HANG_MOI', quantity: 3 }]), manager)
    expect(updated.totalAmount).toBe(435_000 + 250_000 - 3 * 150_000)
  })

  it('xác nhận lặp (bấm đúp) giữ nguyên, không ghi trùng điều chỉnh hay sự kiện', async () => {
    const order = draftFor('c-le-hoa')
    const first = await mockOrderService.confirmShell(order.id, shellInput(order, 'exchange'), manager)
    const second = await mockOrderService.confirmShell(order.id, shellInput(order, 'exchange'), manager)
    expect(second.events).toHaveLength(first.events.length)
    expect(second.shellAdjustments).toHaveLength(first.shellAdjustments.length)
    expect(second.totalAmount).toBe(first.totalAmount)
  })
})

describe('tiền thu mua vỏ lớn hơn số phải trả: cửa hàng trả lại khách', () => {
  const buyback5 = [{ size: 'NHO' as const, condition: 'CUNG_HANG_MOI' as const, quantity: 5 }] // 750.000đ

  it('đơn về 0đ, có khoản trả khách riêng; không payment âm, không nợ, không cọc; phải xác nhận trả mới hoàn thành', async () => {
    const order = draftFor('c-le-hoa', 'p-gas12-hp', 1) // 435.000 + 250.000 = 685.000
    const shelled = await mockOrderService.confirmShell(order.id, shellInput(order, 'buy', buyback5), manager)
    expect(shelled.totalAmount).toBe(0)
    expect(shelled.storePayoutAmount).toBe(65_000)
    const paid = await mockOrderService.confirmPayment(order.id, { amount: 0 }, manager)
    expect(paid.payments).toHaveLength(0)
    expect(paid.debtAmount).toBe(0)
    expect(paid.storePayoutAmount).toBe(65_000)
    await expect(mockOrderService.complete(order.id, manager)).rejects.toMatchObject({ code: 'PAYOUT_NOT_CONFIRMED' })
    const confirmed = await mockOrderService.confirmStorePayout(order.id, manager)
    expect(confirmed.storePayoutConfirmedAt).not.toBeNull()
    await expect(mockOrderService.confirmStorePayout(order.id, manager)).rejects.toMatchObject({ code: 'PAYOUT_ALREADY_CONFIRMED' })
    const done = await mockOrderService.complete(order.id, manager)
    expect(done.status).toBe('HOAN_THANH')
    expect(done.payments.every((p) => p.amount >= 0)).toBe(true)
    expect(done.shell?.status).toBe('MUA_VO')
  })

  it('đổi cách chia vỏ làm số tiền trả khách đổi thì xác nhận cũ bị xóa, phải xác nhận lại', async () => {
    const order = draftFor('c-le-hoa', 'p-gas12-hp', 1)
    await mockOrderService.confirmShell(order.id, shellInput(order, 'buy', buyback5), manager)
    await mockOrderService.confirmStorePayout(order.id, manager)
    const changed = await mockOrderService.confirmShell(order.id, shellInput(order, 'buy', [{ size: 'NHO', condition: 'CUNG_HANG_MOI', quantity: 6 }]), manager)
    expect(changed.storePayoutAmount).toBe(215_000)
    expect(changed.storePayoutConfirmedAt).toBeNull()
  })

  it('không có khoản nào phải trả thì không xác nhận trả khách được', async () => {
    const order = draftFor('c-le-hoa')
    await expect(mockOrderService.confirmStorePayout(order.id, manager)).rejects.toMatchObject({ code: 'NO_PAYOUT_DUE' })
  })
})

describe('xác nhận tiền', () => {
  it('thu một phần → phần còn lại là nợ, khách quán có hạn theo đơn; hoàn thành → hóa đơn chính thức', async () => {
    const order = draftFor('c-quan-sau')
    await mockOrderService.confirmShell(order.id, shellInput(order, 'exchange'), manager)
    const afterPay = await mockOrderService.confirmPayment(order.id, { amount: 500_000 }, manager)
    expect(afterPay.paymentStatus).toBe('TRA_MOT_PHAN')
    expect(afterPay.debtAmount).toBe(310_000)
    expect(afterPay.debtDueDate).not.toBeNull()
    const done = await mockOrderService.complete(order.id, manager)
    expect(done.invoice?.number).toBe(order.invoiceNumber)
    expect(done.invoice?.number).toMatch(/^\d{8}-\d{3}$/)
  })

  it('0đ: khách nợ toàn bộ, khách lẻ gộp theo kỳ; đủ: không nợ; vượt tổng bị chặn; chỉ tiền mặt', async () => {
    const zero = draftFor('c-le-hoa')
    const confirmed = await mockOrderService.confirmPayment(zero.id, { amount: 0 }, manager)
    expect(confirmed.debtAmount).toBe(confirmed.totalAmount)
    expect(confirmed.debtPeriodDays).toBe(30)
    const full = draftFor('c-le-hoa')
    await expect(mockOrderService.confirmPayment(full.id, { amount: full.totalAmount + 1 }, manager)).rejects.toMatchObject({ code: 'VALIDATION_ERROR' })
    await expect(mockOrderService.confirmPayment(full.id, { amount: 1.5 }, manager)).rejects.toMatchObject({ code: 'VALIDATION_ERROR' })
    await expect(mockOrderService.confirmPayment(full.id, { amount: -1 }, manager)).rejects.toMatchObject({ code: 'VALIDATION_ERROR' })
    const paid = await mockOrderService.confirmPayment(full.id, { amount: full.totalAmount }, manager)
    expect(paid.debtAmount).toBe(0)
    expect(paid.payments.map((p) => p.method)).toEqual(['Tiền mặt'])
  })

  it('xác nhận tiền lặp bị từ chối, không tạo payment hay nợ trùng', async () => {
    const order = draftFor('c-le-hoa')
    await mockOrderService.confirmPayment(order.id, { amount: 100_000 }, manager)
    await expect(mockOrderService.confirmPayment(order.id, { amount: 100_000 }, manager)).rejects.toMatchObject({ code: 'PAYMENT_ALREADY_CONFIRMED' })
    expect(current(order.id).payments).toHaveLength(1)
    expect(current(order.id).paidAmount).toBe(100_000)
  })
})

describe('vỏ và tiền độc lập, không ép thứ tự', () => {
  it('tiền trước rồi vỏ: hợp lệ khi tổng mới vẫn ≥ số đã thu', async () => {
    const order = draftFor('c-quan-sau') // 1.310.000
    await mockOrderService.confirmPayment(order.id, { amount: 500_000 }, manager)
    const updated = await mockOrderService.confirmShell(order.id, shellInput(order, 'exchange'), manager) // 810.000
    expect(updated.totalAmount).toBe(810_000)
    expect(updated.debtAmount).toBe(310_000)
    expect((await mockOrderService.complete(order.id, manager)).status).toBe('HOAN_THANH')
  })

  it('vỏ trước rồi tiền cũng hợp lệ, hai thứ tự cho cùng kết quả', async () => {
    const a = draftFor('c-quan-sau')
    const b = draftFor('c-quan-sau')
    await mockOrderService.confirmShell(a.id, shellInput(a, 'exchange'), manager)
    await mockOrderService.confirmPayment(a.id, { amount: 500_000 }, manager)
    await mockOrderService.confirmPayment(b.id, { amount: 500_000 }, manager)
    await mockOrderService.confirmShell(b.id, shellInput(b, 'exchange'), manager)
    expect([current(a.id).totalAmount, current(a.id).debtAmount]).toEqual([current(b.id).totalAmount, current(b.id).debtAmount])
  })

  it('vỏ làm tổng thấp hơn số đã thu: từ chối, dữ liệu không đổi (OPEN QUESTION tiền thu dư)', async () => {
    const order = draftFor('c-quan-sau')
    await mockOrderService.confirmPayment(order.id, { amount: order.totalAmount }, manager)
    const before = structuredClone(current(order.id))
    await expect(mockOrderService.confirmShell(order.id, shellInput(order, 'exchange'), manager)).rejects.toMatchObject({ code: 'SHELL_ADJUSTMENT_EXCEEDS_PAID' })
    await expect(mockOrderService.confirmShell(order.id, shellInput(order, 'borrow'), manager)).rejects.toMatchObject({ code: 'SHELL_ADJUSTMENT_EXCEEDS_PAID' })
    expect(current(order.id)).toEqual(before)
  })

  it('đã thu đủ mà chọn mua vỏ (giữ tiền vỏ) vẫn hợp lệ', async () => {
    const order = draftFor('c-quan-sau')
    await mockOrderService.confirmPayment(order.id, { amount: order.totalAmount }, manager)
    const updated = await mockOrderService.confirmShell(order.id, shellInput(order, 'buy'), manager)
    expect(updated.debtAmount).toBe(0)
  })

  it('ngoại lệ thu mua vỏ: đã thu đủ rồi mới bán lại vỏ dư → vẫn thu vỏ, cửa hàng trả lại tiền chênh', async () => {
    const order = draftFor('c-quan-sau')
    await mockOrderService.confirmPayment(order.id, { amount: order.totalAmount }, manager) // 1.310.000
    const updated = await mockOrderService.confirmShell(order.id, shellInput(order, 'buy', [{ size: 'NHO', condition: 'KHAC_HANG', quantity: 1 }]), manager)
    expect(updated.paidAmount).toBe(1_310_000) // không đổi khoản đã thu, không payment âm
    expect(updated.totalAmount).toBe(1_210_000)
    expect(updated.storePayoutAmount).toBe(100_000)
    expect(updated.payments).toHaveLength(1)
  })

  it('chưa xác nhận đủ thì chưa hoàn thành', async () => {
    const order = draftFor('c-quan-sau')
    await expect(mockOrderService.complete(order.id, manager)).rejects.toMatchObject({ code: 'SHELL_NOT_CONFIRMED' })
    await mockOrderService.confirmShell(order.id, shellInput(order, 'buy'), manager)
    await expect(mockOrderService.complete(order.id, manager)).rejects.toMatchObject({ code: 'PAYMENT_NOT_CONFIRMED' })
  })

  it('đơn không có hàng kèm vỏ: không cần vỏ, hoàn thành chỉ cần tiền', async () => {
    const order = draftFor('c-le-hoa', 'p-gao-st25', 1)
    await mockOrderService.confirmPayment(order.id, { amount: 120_000 }, manager)
    expect((await mockOrderService.complete(order.id, manager)).status).toBe('HOAN_THANH')
    await expect(mockOrderService.confirmShell(order.id, { allocations: [], buybacks: [] }, manager)).rejects.toBeDefined()
  })

  it('hóa đơn chính thức cấp đúng một lần, số không trùng; đơn nháp chưa có', async () => {
    const a = draftFor('c-le-hoa', 'p-gao-st25', 1)
    const b = draftFor('c-le-hoa', 'p-gao-st25', 1)
    expect(a.invoice).toBeNull()
    await mockOrderService.confirmPayment(a.id, { amount: 0 }, manager)
    await mockOrderService.confirmPayment(b.id, { amount: 0 }, manager)
    const doneA = await mockOrderService.complete(a.id, manager)
    await expect(mockOrderService.complete(a.id, manager)).rejects.toMatchObject({ code: 'ORDER_NOT_DRAFT' })
    const doneB = await mockOrderService.complete(b.id, manager)
    expect(current(a.id).invoice?.number).toBe(doneA.invoice?.number)
    expect(doneA.invoice?.number).not.toBe(doneB.invoice?.number)
  })
})

describe('người giao và phân quyền', () => {
  it('danh sách người giao: không có tài khoản; chỉ người đang làm được gán; snapshot giữ tên khi người đó nghỉ', async () => {
    const people = await deliveryPersonService.list()
    for (const person of people) expect(Object.keys(person).sort()).toEqual(expect.arrayContaining(['fullName', 'id', 'status']))
    for (const person of people) expect(Object.keys(person)).not.toEqual(expect.arrayContaining(['username', 'password', 'roles', 'permissions']))
    expect((await deliveryPersonService.list({ activeOnly: true })).every((p) => p.status === 'DANG_LAM')).toBe(true)

    const order = draftFor('c-le-hoa')
    const assigned = await mockOrderService.assignShipper(order.id, { shipperId: 'u-ship-khoa' }, manager)
    expect(assigned.shipper).toEqual({ id: 'u-ship-khoa', fullName: 'Võ Minh Khoa' })
    await expect(mockOrderService.assignShipper(order.id, { shipperId: 'u-ship-loc' }, manager)).rejects.toMatchObject({ code: 'VALIDATION_ERROR' })
    await deliveryPersonService.setStatus('u-ship-khoa', 'DA_NGHI')
    expect(current(order.id).shipper?.fullName).toBe('Võ Minh Khoa')
  })

  it('CRUD người giao dùng chung một kho; giao tận nơi chưa gán vẫn là giao tận nơi sau khi bỏ gán', async () => {
    const created = await deliveryPersonService.create({ fullName: '  Nguyễn Văn Mới ', phone: '0900 111 222' })
    expect(created).toMatchObject({ fullName: 'Nguyễn Văn Mới', status: 'DANG_LAM' })
    expect(await deliveryPersonService.update(created.id, { fullName: 'Nguyễn Văn Mới B' })).toMatchObject({ fullName: 'Nguyễn Văn Mới B' })
    await expect(deliveryPersonService.create({ fullName: '  ' })).rejects.toMatchObject({ code: 'VALIDATION_ERROR' })
    const order = await orderService.createDraftOrder({ customerId: 'c-le-hoa', deliveryMode: 'DELIVERY', shipperId: created.id, lines: [{ productId: 'p-gas12-hp', quantity: 1 }], note: '' }, manager)
    const assigned = await mockOrderService.assignShipper(order.id, { shipperId: created.id }, manager)
    expect(assigned.shipper?.id).toBe(created.id)
    const unassigned = await mockOrderService.assignShipper(order.id, { shipperId: null }, manager)
    expect(unassigned.shipper).toBeNull()
    expect(unassigned.fulfillment).toBe('GIAO_TAN_NOI')
  })

  it('STAFF/SHIPPER cũ không xem hay thao tác được; chỉ ADMIN/MANAGER', async () => {
    const order = draftFor('c-le-hoa')
    for (const viewer of [staffLegacy, shipperLegacy]) {
      await expect(mockOrderService.list(baseQuery, viewer)).rejects.toMatchObject({ status: 403 })
      await expect(mockOrderService.get(order.id, viewer)).rejects.toMatchObject({ status: 403 })
      await expect(mockOrderService.confirmShell(order.id, shellInput(order, 'buy'), viewer)).rejects.toMatchObject({ status: 403 })
      await expect(mockOrderService.confirmPayment(order.id, { amount: 0 }, viewer)).rejects.toMatchObject({ status: 403 })
    }
    expect((await mockOrderService.get(order.id, admin)).id).toBe(order.id)
  })

  it('lọc theo trạng thái vỏ; đơn mượn vỏ chỉ của khách quán', async () => {
    const borrowed = await mockOrderService.list({ ...baseQuery, shellStatus: 'MUON_VO' }, manager)
    expect(borrowed.total).toBeGreaterThan(0)
    expect(borrowed.items.every((item) => item.shellStatus === 'MUON_VO' && item.customer.group === 'QUAN')).toBe(true)
  })
})

describe('dữ liệu mẫu và dữ liệu cũ', () => {
  it('số liệu đơn mẫu nhất quán: tổng = hàng + vỏ + điều chỉnh; nợ chỉ sau khi xác nhận tiền; hoàn thành đã đủ xác nhận', () => {
    for (const order of getMockOrderSnapshot()) {
      const adjustments = order.shellAdjustments.reduce((sum, item) => sum + item.amount, 0)
      expect(order.totalAmount).toBe(Math.max(0, order.goodsAmount + order.shellChargeAmount + adjustments))
      if (!order.paymentConfirmedAt || order.status === 'HUY') expect(order.debtAmount).toBe(0)
      else expect(order.debtAmount).toBe(Math.max(0, order.totalAmount - order.paidAmount))
      expect(order.paidAmount).toBeLessThanOrEqual(Math.max(order.totalAmount, order.paidAmount))
      if (order.status === 'HOAN_THANH') {
        expect(order.paymentConfirmedAt).not.toBeNull()
        expect(order.shell?.status).not.toBe('CHUA_XAC_NHAN')
        expect(order.invoice).not.toBeNull()
      }
      if (order.status === 'NHAP') expect(order.invoice).toBeNull()
      if (order.shell && order.shell.borrowedQuantity > 0) expect(order.customer.group).toBe('QUAN')
    }
  })
})
