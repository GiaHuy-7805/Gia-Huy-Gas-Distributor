import { beforeEach, describe, expect, it } from 'vitest'
import { addDaysIso, todayIsoDate } from '../../shared/utils/date'
import { debtService } from '../debts/services/debtService'
import { createDraftOrder } from '../orders/mocks/draftOrder'
import { getOrderStore, resetOrderStore } from '../orders/mocks/orderStore'
import { orderService } from '../orders/services/orderService'
import { getMockOrderSnapshot, mockOrderService } from '../orders/services/mockOrderService'
import { shellInput } from '../orders/services/shellTestHelpers'
import type { OrderDetail, OrderViewer } from '../orders/types'
import { customerService } from './services/customerService'
import type { CustomerCreateInput, CustomerListQuery } from './types'

const manager: OrderViewer = { id: 'u-manager', roles: ['MANAGER'] }
const today = todayIsoDate()

beforeEach(() => resetOrderStore())

const listQuery = (overrides: Partial<CustomerListQuery> = {}): CustomerListQuery => ({ q: '', group: 'ALL', status: 'ALL', hasDebt: false, overdue: false, borrowingShell: false, page: 1, pageSize: 500, ...overrides })
const customers = async (overrides: Partial<CustomerListQuery> = {}) => (await customerService.list(listQuery(overrides))).items
const debts = async () => (await debtService.list({ q: '', group: 'ALL', status: 'ALL', dueFrom: null, dueTo: null, page: 1, pageSize: 500 })).items
const draftFor = (customerId: string, productId = 'p-gas12-hp', quantity = 2): OrderDetail =>
  createDraftOrder(getOrderStore(), { customerId, lines: [{ productId, quantity }] })
const current = (id: string): OrderDetail => getMockOrderSnapshot().find((order) => order.id === id)!
const customerOf = async (id: string) => (await customers()).find((item) => item.id === id)!

describe('khách hàng đọc từ đơn hàng thật', () => {
  it('danh sách khách chính là danh sách khách của kho đơn chuẩn (cùng mã, cùng tên) và không còn khách demo riêng', async () => {
    const list = await customers()
    const canonical = getOrderStore().customers
    expect(list.map((item) => item.id).sort()).toEqual(canonical.map((item) => item.id).sort())
    expect(list.map((item) => item.code)).toEqual(expect.arrayContaining(['KH0001', 'KH0101']))
    expect(list.some((item) => item.code.startsWith('DEMO-'))).toBe(false)
  })

  it('tổng nợ và nợ quá hạn của từng khách = tổng các khoản nợ của khách đó ở trang Công nợ; tổng toàn bộ khớp', async () => {
    const list = await customers()
    const receivables = await debts()
    let total = 0
    for (const customer of list) {
      const mine = receivables.filter((item) => item.customerId === customer.id)
      expect(customer.totalDebt, customer.code).toBe(mine.reduce((sum, item) => sum + item.remaining, 0))
      expect(customer.overdueDebt, customer.code).toBe(mine.filter((item) => item.status === 'QUA_HAN').reduce((sum, item) => sum + item.remaining, 0))
      total += customer.totalDebt
    }
    expect(total).toBe((await debtService.summary({ group: 'ALL', collectedFrom: '2000-01-01', collectedTo: '2999-12-31' })).totalOutstanding.amount)
    expect(total).toBe(getMockOrderSnapshot().reduce((sum, order) => sum + order.debtAmount, 0))
  })

  it('chi tiết khách hiển thị đúng đơn thật của khách, không có tình huống vỏ V1–V4 hay cọc trên đơn', async () => {
    const detail = await customerService.get('c-quan-sau')
    const real = getMockOrderSnapshot().filter((order) => order.customer.id === 'c-quan-sau')
    expect(detail.orders.map((order) => order.code).sort()).toEqual(real.map((order) => order.code).sort())
    for (const order of detail.orders) {
      const source = real.find((item) => item.code === order.code)!
      expect(order).toMatchObject({ total: source.totalAmount, paid: source.paidAmount, debt: source.debtAmount, status: source.status })
      expect(order).not.toHaveProperty('shellCase')
      expect(order).not.toHaveProperty('deposit')
    }
    expect(detail.debts.reduce((sum, item) => sum + item.remaining, 0)).toBe(detail.totalDebt)
    expect(detail.payments.reduce((sum, item) => sum + item.amount, 0)).toBe(real.reduce((sum, order) => sum + order.paidAmount, 0))
  })

  it('tạo đơn nháp không đổi nợ; xác nhận tiền thiếu và thu nợ đổi số nợ giống nhau ở Khách hàng, Công nợ, Đơn', async () => {
    const before = await customerOf('c-quan-coba')
    const draft = draftFor('c-quan-coba')
    expect((await customerOf('c-quan-coba')).totalDebt).toBe(before.totalDebt)

    await mockOrderService.confirmPayment(draft.id, { amount: 100_000 }, manager)
    const order = current(draft.id)
    const afterConfirm = await customerService.get('c-quan-coba')
    expect(afterConfirm.totalDebt).toBe(before.totalDebt + order.debtAmount)
    expect(afterConfirm.debts.find((item) => item.label === `Đơn ${draft.code}`)).toMatchObject({ amount: order.totalAmount, paid: 100_000, remaining: order.debtAmount })

    // Hạn nợ tính từ ngày tạo đơn (khách quán Bún Bò Cô Ba: 10 ngày), cùng một hạn ở Khách hàng và Công nợ.
    const dueDate = addDaysIso(today, 10)
    expect(afterConfirm.debts.find((item) => item.label === `Đơn ${draft.code}`)?.dueDate).toBe(dueDate)
    const receivable = (await debts()).find((item) => item.label === `Đơn ${draft.code}`)!
    expect(receivable.dueDate).toBe(dueDate)
    await debtService.recordPayment(receivable.id, { amount: 150_000, methodCode: 'TIEN_MAT', paidAt: today, note: '', idempotencyKey: 'c1' }, 'u-manager')
    await debtService.recordPayment(receivable.id, { amount: 150_000, methodCode: 'TIEN_MAT', paidAt: today, note: '', idempotencyKey: 'c1' }, 'u-manager') // thử lại
    const afterPay = await customerService.get('c-quan-coba')
    expect(afterPay.totalDebt).toBe(before.totalDebt + order.debtAmount - 150_000)
    expect(afterPay.totalDebt).toBe((await customerOf('c-quan-coba')).totalDebt)
    expect(afterPay.totalDebt).toBe((await debts()).filter((item) => item.customerId === 'c-quan-coba').reduce((sum, item) => sum + item.remaining, 0))
    expect(afterPay.payments.filter((payment) => payment.appliedTo === draft.code)).toHaveLength(2)
    expect(afterPay.orders.find((item) => item.code === draft.code)).toMatchObject({ paid: 250_000, debt: order.debtAmount - 150_000 })
  })

  it('đơn hủy không còn nợ và không tính vỏ đang mượn', async () => {
    const draft = draftFor('c-quan-lau79', 'p-gas12-hp', 2)
    await mockOrderService.confirmShell(draft.id, shellInput(draft, 'borrow'), manager)
    await mockOrderService.confirmPayment(draft.id, { amount: 0 }, manager)
    const withOrder = await customerOf('c-quan-lau79')
    await mockOrderService.cancel(draft.id, { reason: '' }, manager)
    const after = await customerOf('c-quan-lau79')
    expect(after.totalDebt).toBe(withOrder.totalDebt - current(draft.id).totalAmount)
    expect(after.shellBorrowedCount).toBe(withOrder.shellBorrowedCount - 2)
  })

  it('vỏ đang mượn = đã mượn trừ đã trả sau mỗi lần xác nhận / thu hồi', async () => {
    const before = (await customerOf('c-quan-coba')).shellBorrowedCount
    const draft = draftFor('c-quan-coba', 'p-gas12-hp', 3)
    expect((await customerOf('c-quan-coba')).shellBorrowedCount).toBe(before) // nháp chưa xác nhận vỏ
    await mockOrderService.confirmShell(draft.id, shellInput(draft, 'borrow'), manager)
    expect((await customerOf('c-quan-coba')).shellBorrowedCount).toBe(before + 3)
    await mockOrderService.returnShell(draft.id, 1, manager)
    await mockOrderService.returnShell(draft.id, 1, manager)
    const detail = await customerService.get('c-quan-coba')
    expect(detail.shellBorrowedCount).toBe(before + 1)
    expect(detail.shellDebts.find((item) => item.orderCode === draft.code)).toMatchObject({ borrowedQuantity: 3, returnedQuantity: 2, outstandingQuantity: 1 })
    expect(detail.shellBorrowedCount).toBe(detail.shellDebts.reduce((sum, item) => sum + item.outstandingQuantity, 0))
    const fromOrders = getMockOrderSnapshot().filter((order) => order.customer.id === 'c-quan-coba' && order.status !== 'HUY')
      .reduce((sum, order) => sum + (order.shell ? order.shell.borrowedQuantity - (order.shell.returnedQuantity ?? 0) : 0), 0)
    expect(detail.shellBorrowedCount).toBe(fromOrders)
    // Xác nhận "đã thu"/"thu vỏ mới" không tạo nợ vỏ.
    const other = draftFor('c-quan-coba', 'p-gas12-hp', 1)
    await mockOrderService.confirmShell(other.id, shellInput(other, 'exchange'), manager)
    expect((await customerOf('c-quan-coba')).shellBorrowedCount).toBe(before + 1)
  })

  it('khách tạo ở Khách hàng dùng được ngay ở Tạo đơn; sửa hồ sơ ghi vào khách chuẩn nhưng đơn cũ giữ ảnh chụp', async () => {
    const input: CustomerCreateInput = {
      name: 'Quán Mới Thử', contactPerson: 'Chị Lan', phone: '0911222333', address: '1 Đường Thử', note: 'ghi chú', group: 'QUAN',
      credit: { allowCredit: true, creditLimit: 3_000_000, collectionPeriodDays: null, paymentDueDays: 10 },
      shell: { status: 'KHONG_CO', quantity: 0, condition: null, inspected: false, note: '' }, agreedPrices: [],
    }
    const created = await customerService.create(input)
    expect(created.code).toBe('KH0106')
    expect(created.totalDebt).toBe(0)
    expect(getOrderStore().customers.some((item) => item.id === created.id)).toBe(true)
    expect((await orderService.searchCustomers('Quán Mới Thử')).map((item) => item.id)).toContain(created.id)

    const draft = draftFor(created.id)
    await customerService.update(created.id, { ...input, name: 'Quán Đổi Tên', credit: { ...input.credit, paymentDueDays: 20 } })
    expect((await orderService.searchCustomers('Đổi Tên')).map((item) => item.id)).toContain(created.id)
    expect(current(draft.id).customer.name).toBe('Quán Mới Thử')
    const detail = await customerService.get(created.id)
    expect(detail).toMatchObject({ name: 'Quán Đổi Tên', contactPerson: 'Chị Lan', note: 'ghi chú' })
    expect(detail.credit.paymentDueDays).toBe(20)
  })

  it('đặt lại kho đơn thì hồ sơ riêng (ghi chú, ngừng giao dịch) cũng đặt lại, không rò sang kho mới', async () => {
    await customerService.setStatus('c-le-hoa', 'NGUNG')
    expect((await customerOf('c-le-hoa')).status).toBe('NGUNG')
    resetOrderStore()
    expect((await customerOf('c-le-hoa')).status).toBe('HOAT_DONG')
  })

  it('bộ lọc "có nợ", "quá hạn", "đang mượn vỏ" dựa trên số dẫn xuất', async () => {
    for (const customer of await customers({ hasDebt: true })) expect(customer.totalDebt).toBeGreaterThan(0)
    for (const customer of await customers({ borrowingShell: true })) expect(customer.shellBorrowedCount).toBeGreaterThan(0)
    for (const customer of await customers({ overdue: true })) expect(customer.overdueDebt).toBeGreaterThan(0)
    expect((await customers({ q: '0905112233' })).map((item) => item.code)).toEqual(['KH0001'])
  })
})
