import { beforeEach, describe, expect, it } from 'vitest'
import { addDaysIso } from '../../../shared/utils/date'
import { getVietnamDateKey } from '../../../shared/utils/format'
import { buildReceivables } from '../../debts/services/receivableReadModel'
import { mockInventoryService } from '../../inventory/mocks/inventoryMock'
import { borrowedShellsOf } from '../../reports/readModel/orderReadModel'
import { orderRecordsService } from './orderRecordsService'
import { getDebtWarnings, resolveDebtTerms } from '../lib/debtTerms'
import { createDraftOrder } from '../mocks/draftOrder'
import { getOrderStore, resetOrderStore } from '../mocks/orderStore'
import type { ConfirmOrderInput, ConfirmShellInput, OrderDetail, OrderViewer } from '../types'
import { getMockOrderSnapshot, mockOrderService } from './mockOrderService'
import { orderService } from './orderService'

const manager: OrderViewer = { id: 'u-manager', roles: ['MANAGER'] }
const admin: OrderViewer = { id: 'u-admin', roles: ['ADMIN'] }
const today = getVietnamDateKey()
const query = { q: '', dateFrom: '', dateTo: '', sellerId: '', shipperId: '', status: '' as const, paymentStatus: '' as const, shellStatus: '' as const, sortBy: 'createdAt' as const, sortDir: 'desc' as const, page: 1, pageSize: 100 }

beforeEach(() => resetOrderStore())

const stock = (productId: string) => getOrderStore().products.find((product) => product.id === productId)!
const current = (id: string) => getMockOrderSnapshot().find((order) => order.id === id)!
const draft = (customerId: string, productId = 'p-gas12-hp', quantity = 2, shellCount?: number): OrderDetail =>
  createDraftOrder(getOrderStore(), { customerId, lines: [{ productId, quantity, ...(shellCount === undefined ? {} : { shellCount }) }] })

/** Chia vỏ theo từng dòng: mua `buy`, mượn `borrow`, phần còn lại khách đổi (trả lại). */
function shellByLine(order: Pick<OrderDetail, 'lines'>, buy: number, borrow = 0, buybacks: ConfirmShellInput['buybacks'] = []): ConfirmShellInput {
  return {
    allocations: order.lines.flatMap((line) => (line.shell ? [{ lineId: line.id, size: line.shell.size, buy, borrow, exchange: Math.max(0, line.quantity - buy - borrow) }] : [])),
    buybacks,
  }
}
const confirmInput = (patch: Partial<ConfirmOrderInput> = {}): ConfirmOrderInput => ({ shell: null, amount: 0, debtDueDate: null, approveShortage: false, payoutConfirmed: false, ...patch })

describe('hóa đơn: một đơn một số, sinh khi tạo đơn', () => {
  it('số YYYYMMDD-001 tăng dần theo ngày, giữ nguyên khi hoàn thành', async () => {
    const a = draft('c-le-hoa', 'p-gao-st25', 1)
    const b = draft('c-le-hoa', 'p-gao-st25', 1)
    const prefix = today.replaceAll('-', '')
    expect(a.invoiceNumber).toMatch(new RegExp(`^${prefix}-\\d{3}$`))
    expect(Number(b.invoiceNumber.slice(-3))).toBe(Number(a.invoiceNumber.slice(-3)) + 1)
    const { order } = await mockOrderService.confirmOrder(a.id, confirmInput({ amount: 120_000 }), manager)
    expect(order.invoice?.number).toBe(a.invoiceNumber)
    expect(order.invoiceNumber).toBe(a.invoiceNumber)
  })

  it('đổi tổng tiền thì thêm revision mới, không ghi đè revision cũ', async () => {
    const order = draft('c-le-hoa', 'p-gas12-hp', 2, 2)
    expect(order.revisions).toHaveLength(1)
    const first = order.revisions[0]!
    const { order: done } = await mockOrderService.confirmOrder(order.id, confirmInput({ shell: shellByLine(order, 0), amount: 870_000 }), manager)
    expect(done.revisions).toHaveLength(2)
    expect(done.revisions[0]).toEqual(first)
    expect(done.revisions[1]?.totalAmount).toBe(870_000)
    expect(first.totalAmount).toBe(870_000 + 500_000)
  })
})

describe('Vỏ kèm theo và tiền vỏ', () => {
  it('mặc định 0 vỏ: tổng chỉ là tiền gas; mỗi vỏ kèm theo cộng giá vỏ bán', async () => {
    const none = await orderService.createDraftOrder({ customerId: 'c-le-hoa', deliveryMode: 'PICKUP', lines: [{ productId: 'p-gas12-hp', quantity: 2, shellCount: 0 }], note: '' }, manager)
    expect(none.totalAmount).toBe(870_000)
    const one = await orderService.createDraftOrder({ customerId: 'c-le-hoa', deliveryMode: 'PICKUP', lines: [{ productId: 'p-gas12-hp', quantity: 2, shellCount: 1 }], note: '' }, manager)
    expect(one.totalAmount).toBe(870_000 + 250_000)
  })

  it('khi tạo đơn, vỏ kèm theo không vượt số bình', async () => {
    await expect(orderService.createDraftOrder({ customerId: 'c-le-hoa', deliveryMode: 'PICKUP', lines: [{ productId: 'p-gas12-hp', quantity: 2, shellCount: 3 }], note: '' }, manager)).rejects.toMatchObject({ status: 422 })
  })

  it('khi sửa nháp được vượt số bình; xác nhận mua đủ số vỏ đó thì giữ đúng tiền vỏ', async () => {
    const order = draft('c-le-hoa', 'p-gas12-hp', 1, 1)
    const edited = await mockOrderService.updateDraft(order.id, { customerId: 'c-le-hoa', deliveryMode: 'PICKUP', lines: [{ productId: 'p-gas12-hp', quantity: 1, shellCount: 3 }], note: '' }, manager)
    expect(edited.shellChargeAmount).toBe(750_000)
    const { order: done } = await mockOrderService.confirmOrder(edited.id, confirmInput({ shell: shellByLine(edited, 3), amount: 435_000 + 750_000 }), manager)
    expect(done.totalAmount).toBe(435_000 + 750_000)
    // 1 bình đầy xuất; 2 vỏ rỗng bán thêm ngoài số bình.
    expect(stock('p-gas12-hp')).toMatchObject({ stockFull: 23, stockEmpty: 7 })
  })

  it('đổi vỏ làm tổng tiền tính lại; mặc định vỏ khách trả = số bình − số vỏ mua', async () => {
    const order = draft('c-le-hoa', 'p-gas12-hp', 2)
    // dữ liệu cũ: không khai vỏ kèm theo → tính vỏ cho mọi bình (1.370.000đ); khách mua 1, đổi 1 → 435.000 + 435.000 + 250.000
    const { order: done } = await mockOrderService.confirmOrder(order.id, confirmInput({ shell: shellByLine(order, 1), amount: 1_120_000 }), manager)
    expect(done.totalAmount).toBe(1_120_000)
    expect(done.shell?.allocations[0]).toMatchObject({ buy: 1, exchange: 1, borrow: 0 })
  })

  it('khách lẻ cũng ghi được nợ vỏ; vỏ khách bán lại trừ theo giá thu mua', async () => {
    const retail = draft('c-le-hoa', 'p-gas12-hp', 1, 0)
    const { order: owing } = await mockOrderService.confirmOrder(retail.id, confirmInput({ shell: shellByLine(retail, 0, 1), amount: 0, debtDueDate: addDaysIso(today, 5) }), manager)
    expect(owing.shell?.borrowedQuantity).toBe(1)
    const shop = draft('c-quan-sau', 'p-gas12-hp', 1, 0)
    const { order } = await mockOrderService.confirmOrder(shop.id, confirmInput({ shell: shellByLine(shop, 0, 1, [{ size: 'NHO', condition: 'KHAC_HANG', quantity: 1 }]), amount: 305_000 }), manager)
    // 405.000 (giá thỏa thuận) − 100.000 (thu mua khác hãng)
    expect(order.totalAmount).toBe(305_000)
    expect(order.shell?.borrowedQuantity).toBe(1)
    // vỏ mượn không về kho; vỏ khách bán lại về kho vỏ rỗng
    expect(stock('p-gas12-hp').stockEmpty).toBe(9 + 1)
  })
})

describe('Đơn hoàn thành vẫn thu hồi được vỏ mượn (trang Khách hàng, tab Vỏ)', () => {
  it('xác nhận vỏ theo từng dòng vẫn ghi số vỏ mượn; thu hồi từng phần qua orderRecordsService sau khi đơn hoàn thành', async () => {
    const order = draft('c-quan-sau', 'p-gas12-hp', 3, 0)
    const base = borrowedShellsOf(getMockOrderSnapshot()).find((item) => item.customerId === 'c-quan-sau')?.shellCount ?? 0
    const { order: done } = await mockOrderService.confirmOrder(order.id, confirmInput({ shell: shellByLine(order, 0, 2), amount: 3 * 405_000 }), manager)
    expect(done).toMatchObject({ status: 'HOAN_THANH', shell: { status: 'MUON_VO', borrowedQuantity: 2 } })
    const outstanding = () => borrowedShellsOf(getMockOrderSnapshot()).find((item) => item.customerId === 'c-quan-sau')?.shellCount ?? 0
    expect(outstanding()).toBe(base + 2)
    const partly = await orderRecordsService.returnShell(order.id, 1, manager)
    expect(partly.shell?.returnedQuantity).toBe(1)
    expect(outstanding()).toBe(base + 1)
    await orderRecordsService.returnShell(order.id, 1, manager)
    expect(outstanding()).toBe(base)
    await expect(orderRecordsService.returnShell(order.id, 1, manager)).rejects.toMatchObject({ code: 'VALIDATION_ERROR' })
    expect(current(order.id).status).toBe('HOAN_THANH')
  })
})

describe('Xác nhận: tiền, hạn nợ', () => {
  it('thu đủ: hoàn thành, hóa đơn chính thức, không nợ', async () => {
    const order = draft('c-le-hoa', 'p-gas12-hp', 2, 0)
    const { order: done } = await mockOrderService.confirmOrder(order.id, confirmInput({ shell: shellByLine(order, 0), amount: 870_000 }), manager)
    expect(done).toMatchObject({ status: 'HOAN_THANH', paidAmount: 870_000, debtAmount: 0 })
    expect(done.invoice?.number).toBe(order.invoiceNumber)
  })

  it('trả thiếu bắt buộc có ngày hẹn, không ở quá khứ; ngày hợp lệ được lưu thành debtDueDate', async () => {
    const order = draft('c-quan-sau', 'p-gas12-hp', 2, 0)
    const input = confirmInput({ shell: shellByLine(order, 0), amount: 300_000 })
    await expect(mockOrderService.confirmOrder(order.id, input, manager)).rejects.toMatchObject({ code: 'VALIDATION_ERROR' })
    await expect(mockOrderService.confirmOrder(order.id, { ...input, debtDueDate: addDaysIso(today, -1) }, manager)).rejects.toMatchObject({ code: 'VALIDATION_ERROR' })
    expect(current(order.id).status).toBe('NHAP')
    const due = addDaysIso(today, 12)
    const { order: done } = await mockOrderService.confirmOrder(order.id, { ...input, debtDueDate: due }, manager)
    expect(done.debtAmount).toBe(810_000 - 300_000)
    expect(done.debtDueDate?.slice(0, 10)).toBe(due)
    expect(done.debtDueDateChosen).toBe(true)
  })

  it('nhập vượt tổng cuối cùng bị chặn, đơn không đổi', async () => {
    const order = draft('c-le-hoa', 'p-gas12-hp', 2, 0)
    await expect(mockOrderService.confirmOrder(order.id, confirmInput({ shell: shellByLine(order, 0), amount: 870_001 }), manager)).rejects.toMatchObject({ code: 'VALIDATION_ERROR' })
    expect(current(order.id)).toMatchObject({ status: 'NHAP', paidAmount: 0 })
  })

  it('xác nhận hai lần: lần hai bị từ chối, không ghi trùng tiền hay tồn', async () => {
    const order = draft('c-le-hoa', 'p-gao-st25', 1)
    await mockOrderService.confirmOrder(order.id, confirmInput({ amount: 120_000 }), manager)
    await expect(mockOrderService.confirmOrder(order.id, confirmInput({ amount: 120_000 }), manager)).rejects.toMatchObject({ code: 'ORDER_NOT_DRAFT' })
    expect(stock('p-gao-st25').stockFull).toBe(39)
  })

  it('công nợ ưu tiên hạn do quản lý chọn; khách lẻ có hạn riêng thành khoản nợ theo đơn; không có thì dùng quy tắc cũ', async () => {
    const shop = draft('c-quan-sau', 'p-gas12-hp', 1, 0)
    const due = addDaysIso(today, 20)
    await mockOrderService.confirmOrder(shop.id, confirmInput({ shell: shellByLine(shop, 0), amount: 0, debtDueDate: due }), manager)
    const retail = draft('c-le-mai', 'p-gas12-hp', 1, 0)
    await mockOrderService.confirmOrder(retail.id, confirmInput({ shell: shellByLine(retail, 0), amount: 0, debtDueDate: due }), manager)
    const store = getOrderStore()
    const receivables = buildReceivables({ orders: store.orders, customers: store.customers }, today)
    expect(receivables.find((item) => item.id === `no-o:${shop.id}`)?.dueDate).toBe(due)
    const own = receivables.find((item) => item.id === `no-o:${retail.id}`)
    expect(own).toMatchObject({ kind: 'ORDER', dueDate: due })
    // đơn mẫu cũ chưa có hạn chọn: vẫn là hạn theo ngày tạo + số ngày hạn của khách
    const legacy = receivables.filter((item) => item.orders.every((entry) => entry.orderId !== shop.id && entry.orderId !== retail.id))
    expect(legacy.length).toBeGreaterThan(0)
  })

  it('điểm mở rộng 06-D: chế độ từng đơn (gợi ý 30 ngày) và chế độ kỳ tháng (khóa cuối tháng)', () => {
    const order = draft('c-quan-sau')
    expect(resolveDebtTerms(null, order, new Date())).toEqual({ mode: 'PER_ORDER', suggestedDueDate: addDaysIso(today, 30), locked: false })
    expect(getDebtWarnings(null, order)).toEqual([])
    const monthlyCustomer = { ...getOrderStore().customers.find((c) => c.id === 'c-quan-sau')!, debtMode: 'THEO_KY' as const }
    expect(resolveDebtTerms(monthlyCustomer, order, new Date('2026-12-10T10:00:00+07:00'))).toEqual({
      mode: 'MONTHLY_CYCLE',
      suggestedDueDate: '2026-12-31',
      locked: true,
    })
  })
})

describe('Xác nhận: tồn kho', () => {
  it('chỉ trừ tồn lúc hoàn thành, kèm phát sinh BAN; đơn nháp và đơn hủy không đổi tồn', async () => {
    const before = stock('p-gas12-hp').stockFull
    const order = draft('c-le-hoa', 'p-gas12-hp', 3, 0)
    expect(stock('p-gas12-hp').stockFull).toBe(before)
    await mockOrderService.confirmOrder(order.id, confirmInput({ shell: shellByLine(order, 0), amount: 3 * 435_000 }), manager)
    // 3 bình đầy xuất; 3 vỏ khách trả về kho vỏ rỗng
    expect(stock('p-gas12-hp')).toMatchObject({ stockFull: before - 3, stockEmpty: 9 + 3 })
    const page = await mockInventoryService.listMovements({ productId: 'p-gas12-hp', type: 'BAN', page: 1, pageSize: 10 })
    expect(page.items[0]).toMatchObject({ fullDelta: -3, emptyDelta: 3, orderCode: order.code })

    const deleted = draft('c-le-hoa', 'p-gas12-hp', 3)
    await mockOrderService.cancel(deleted.id, { reason: '' }, manager)
    expect(stock('p-gas12-hp').stockFull).toBe(before - 3)
  })

  it('không đủ hàng: phải duyệt giảm; phần thiếu thành đơn bổ sung truy về đơn gốc, tồn không âm', async () => {
    const order = draft('c-le-hoa', 'p-gas12-hp', 5, 0)
    stock('p-gas12-hp').stockFull = 3
    await expect(mockOrderService.confirmOrder(order.id, confirmInput({ shell: shellByLine(order, 0), amount: 0, debtDueDate: addDaysIso(today, 3) }), manager)).rejects.toMatchObject({ code: 'INSUFFICIENT_STOCK' })
    expect(current(order.id).status).toBe('NHAP')
    expect(current(order.id).lines[0]?.quantity).toBe(5)

    // Hộp Xác nhận chia vỏ theo phần giao ngay (3 bình), không theo 5 bình đặt.
    const kept = { lines: order.lines.map((line) => ({ ...line, quantity: 3 })) }
    const { order: done, supplement } = await mockOrderService.confirmOrder(order.id, confirmInput({ shell: shellByLine(kept, 0), amount: 3 * 435_000, approveShortage: true }), manager)
    expect(done.lines[0]?.quantity).toBe(3)
    expect(done.totalAmount).toBe(3 * 435_000)
    expect(stock('p-gas12-hp').stockFull).toBe(0)
    expect(supplement).toMatchObject({ status: 'NHAP', supplementOf: { orderId: order.id, invoiceNumber: order.invoiceNumber } })
    expect(supplement?.lines[0]?.quantity).toBe(2)
    expect(supplement?.invoiceNumber).not.toBe(order.invoiceNumber)
  })

  it('kho hết toàn bộ thì không xác nhận được', async () => {
    const order = draft('c-le-hoa', 'p-gas12-hp', 2, 0)
    stock('p-gas12-hp').stockFull = 0
    await expect(mockOrderService.confirmOrder(order.id, confirmInput({ shell: shellByLine(order, 0), approveShortage: true }), manager)).rejects.toMatchObject({ code: 'INSUFFICIENT_STOCK' })
    expect(stock('p-gas12-hp').stockFull).toBe(0)
  })
})

describe('Vòng đời: nháp → hoàn thành hoặc hủy', () => {
  it('đơn hoàn thành khóa hẳn: không sửa, không hủy, không xác nhận lại', async () => {
    const order = draft('c-le-hoa', 'p-gao-st25', 1)
    await mockOrderService.confirmOrder(order.id, confirmInput({ amount: 120_000 }), manager)
    await expect(mockOrderService.cancel(order.id, { reason: 'Nhập nhầm khách' }, admin)).rejects.toMatchObject({ code: 'ORDER_NOT_DRAFT' })
    await expect(mockOrderService.updateDraft(order.id, { customerId: 'c-le-hoa', deliveryMode: 'PICKUP', lines: [{ productId: 'p-gao-st25', quantity: 2 }], note: '' }, manager)).rejects.toMatchObject({ code: 'ORDER_NOT_DRAFT' })
    await expect(mockOrderService.confirmOrder(order.id, confirmInput({ amount: 120_000 }), manager)).rejects.toMatchObject({ code: 'ORDER_NOT_DRAFT' })
    expect(current(order.id).status).toBe('HOAN_THANH')
  })

  it('xóa nháp: thành Đã hủy, không đổi tồn; xóa lần hai bị từ chối', async () => {
    const order = draft('c-le-hoa')
    const gone = await mockOrderService.cancel(order.id, { reason: '' }, manager)
    expect(gone.status).toBe('HUY')
    await expect(mockOrderService.cancel(order.id, { reason: '' }, manager)).rejects.toMatchObject({ code: 'ORDER_ALREADY_CANCELLED' })
  })

  it('đơn hủy ẩn khỏi quản lý; chủ cửa hàng chỉ thấy qua bộ lọc Đã hủy', async () => {
    const order = draft('c-le-hoa')
    await mockOrderService.cancel(order.id, { reason: '' }, manager)
    const ids = async (viewer: OrderViewer, status: '' | 'HUY') => (await mockOrderService.list({ ...query, status }, viewer)).items.map((item) => item.id)
    expect(await ids(manager, '')).not.toContain(order.id)
    expect(await ids(manager, 'HUY')).not.toContain(order.id)
    expect(await ids(admin, '')).not.toContain(order.id)
    expect(await ids(admin, 'HUY')).toContain(order.id)
    await expect(mockOrderService.get(order.id, manager)).rejects.toMatchObject({ status: 404 })
    await expect(mockOrderService.get(order.id, admin)).resolves.toMatchObject({ status: 'HUY' })
  })

  it('sửa nháp: giữ số hóa đơn, giữ giá đã chụp, vỏ phải xác nhận lại, thêm revision', async () => {
    const order = draft('c-quan-sau', 'p-gas12-hp', 1, 0)
    getOrderStore().products.find((product) => product.id === 'p-gas12-hp')!.defaultPrice = 999_000
    const edited = await mockOrderService.updateDraft(order.id, { customerId: 'c-quan-sau', deliveryMode: 'PICKUP', lines: [{ productId: 'p-gas12-hp', quantity: 3, shellCount: 1 }], note: 'đổi số lượng' }, manager)
    expect(edited.invoiceNumber).toBe(order.invoiceNumber)
    expect(edited.lines[0]).toMatchObject({ quantity: 3, unitPrice: 405_000 })
    expect(edited.totalAmount).toBe(3 * 405_000 + 250_000)
    expect(edited.shell?.status).toBe('CHUA_XAC_NHAN')
    expect(edited.revisions.map((item) => item.totalAmount)).toEqual([405_000, 3 * 405_000 + 250_000])
    expect(edited.revisions[0]?.lines[0]?.quantity).toBe(1)
  })
})

describe('Nhận hàng và người giao', () => {
  const request = { customerId: 'c-le-hoa', lines: [{ productId: 'p-gas12-hp', quantity: 1 }], note: '' }

  it('giao tận nơi bắt buộc người giao đang làm; tại quầy không cần', async () => {
    await expect(orderService.createDraftOrder({ ...request, deliveryMode: 'DELIVERY' }, manager)).rejects.toMatchObject({ code: 'VALIDATION_ERROR' })
    await expect(orderService.createDraftOrder({ ...request, deliveryMode: 'DELIVERY', shipperId: 'u-ship-loc' }, manager)).rejects.toMatchObject({ code: 'VALIDATION_ERROR' })
    expect((await orderService.createDraftOrder({ ...request, deliveryMode: 'DELIVERY', shipperId: 'u-ship-tai' }, manager)).shipper?.fullName).toBe('Phạm Văn Tài')
    const pickup = await orderService.createDraftOrder({ ...request, deliveryMode: 'PICKUP', shipperId: 'u-ship-tai' }, manager)
    expect(pickup.shipper).toBeNull()
  })

  it('sửa nháp sang giao tận nơi cũng phải chọn người giao', async () => {
    const order = draft('c-le-hoa')
    await expect(mockOrderService.updateDraft(order.id, { ...request, deliveryMode: 'DELIVERY' }, manager)).rejects.toMatchObject({ code: 'VALIDATION_ERROR' })
  })
})
