import { ApiError } from '../../../shared/api/ApiError'
import { formatVnd, toVietnamDateKey, getVietnamDateKey } from '../../../shared/utils/format'
import { MOCK_SELLER_KEYS, MOCK_STAFF, findMockStaffById } from '../../../shared/mocks/mockDirectory'
import { refreshOrderAmounts } from '../lib/orderAmounts'
import { buildShellConfirmation, shellQuantityOf } from '../lib/shellPricing'
import { applyOrderStock, type OrderStockChange } from '../../inventory/mocks/inventoryMock'
import { findShortages, planConfirmation, productOfLine, splitByShortage, type ConfirmPlan } from '../lib/confirmPlan'
import { endOfMonthKey } from '../lib/debtTerms'
import { createDraftOrder, withShellCounts } from '../mocks/draftOrder'
import { buildOrderLines, describeShellEvent, shellChargeOf, summarizeLines } from '../mocks/mockOrders'
import { getOrderStore } from '../mocks/orderStore'
import type {
  AssignShipperInput, CancelOrderInput, ConfirmOrderInput, CreateDraftOrderRequest, OrderLine, ConfirmPaymentInput, ConfirmShellInput, Customer, DeliveryPersonRef, OrderDetail,
  OrderEvent, OrderListQuery, OrderShellState, OrderSummary, OrderViewer, StaffRef,
} from '../types'

/** Kho mock dùng chung với màn Tạo đơn (`orderStore.ts`): đơn tạo ở đó hiện ngay ở đây. */
const getStore = (): OrderDetail[] => getOrderStore().orders

const delay = (ms = 320) => new Promise<void>((resolve) => setTimeout(resolve, ms))

const hasRole = (viewer: OrderViewer, ...roles: string[]) => viewer.roles.some((role) => roles.includes(role))
/**
 * Chỉ chủ cửa hàng (ADMIN) và quản lý (MANAGER) xem và thao tác. Người giao hàng không có tài khoản: họ mang đơn đi giao,
 * thu tiền/vỏ rồi báo lại, quản lý nhập xác nhận vào hệ thống.
 */
const canManage = (viewer: OrderViewer) => hasRole(viewer, 'ADMIN', 'MANAGER')

const forbidden = (message: string) => new ApiError({ status: 403, code: 'FORBIDDEN', message })
const conflict = (code: string, message: string) => new ApiError({ status: 409, code, message })
const invalid = (message: string, fieldErrors?: Record<string, string>) =>
  new ApiError({ status: 400, code: 'VALIDATION_ERROR', message, ...(fieldErrors ? { fieldErrors } : {}) })

const normalize = (text: string) =>
  text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').toLowerCase().trim()

function toSummary(order: OrderDetail): OrderSummary {
  return {
    id: order.id, code: order.code, createdAt: order.createdAt, customer: order.customer, itemsSummary: order.itemsSummary,
    shellStatus: order.shellStatus, shellQuantity: order.shellQuantity,
    shellOutstanding: order.shell ? Math.max(0, order.shell.borrowedQuantity - (order.shell.returnedQuantity ?? 0)) : 0,
    totalAmount: order.totalAmount, paidAmount: order.paidAmount, debtAmount: order.debtAmount,
    storePayoutAmount: order.storePayoutAmount, storePayoutConfirmedAt: order.storePayoutConfirmedAt,
    seller: order.seller, shipper: order.shipper, fulfillment: order.fulfillment, status: order.status,
    paymentStatus: order.paymentStatus, paymentConfirmedAt: order.paymentConfirmedAt, supplementOf: order.supplementOf,
  }
}

function matches(order: OrderDetail, query: OrderListQuery): boolean {
  if (query.q) {
    const needle = normalize(query.q)
    const digits = query.q.replace(/\D/g, '')
    const hit =
      normalize(order.code).includes(needle) ||
      normalize(order.customer.name).includes(needle) ||
      (digits.length > 0 && order.customer.phone.replace(/\D/g, '').includes(digits))
    if (!hit) return false
  }
  const day = toVietnamDateKey(order.createdAt) ?? ''
  if (query.dateFrom && day < query.dateFrom) return false
  if (query.dateTo && day > query.dateTo) return false
  if (query.sellerId && order.seller.id !== query.sellerId) return false
  if (query.shipperId && order.shipper?.id !== query.shipperId) return false
  if (query.status && order.status !== query.status) return false
  if (query.paymentStatus && order.paymentStatus !== query.paymentStatus) return false
  if (query.shellStatus && order.shellStatus !== query.shellStatus) return false
  return true
}

function compare(a: OrderDetail, b: OrderDetail, query: OrderListQuery): number {
  const factor = query.sortDir === 'asc' ? 1 : -1
  switch (query.sortBy) {
    case 'code': return a.code.localeCompare(b.code) * factor
    case 'customer': return a.customer.name.localeCompare(b.customer.name, 'vi') * factor
    case 'totalAmount': return (a.totalAmount - b.totalAmount) * factor
    case 'paidAmount': return (a.paidAmount - b.paidAmount) * factor
    case 'debtAmount': return (a.debtAmount - b.debtAmount) * factor
    default: return a.createdAt.localeCompare(b.createdAt) * factor
  }
}

function requireViewer(viewer: OrderViewer): void {
  if (!canManage(viewer)) throw forbidden('Chỉ chủ cửa hàng hoặc quản lý được xem và xử lý đơn hàng.')
}

function findVisible(orderId: string, viewer: OrderViewer): OrderDetail {
  requireViewer(viewer)
  const order = getStore().find((item) => item.id === orderId)
  // Đơn hủy ẩn khỏi quản lý.
  if (!order || (order.status === 'HUY' && !hasRole(viewer, 'ADMIN'))) throw new ApiError({ status: 404, code: 'ORDER_NOT_FOUND', message: 'Không tìm thấy đơn hàng.' })
  return order
}

/** Ảnh chụp trạng thái vỏ để so sánh xác nhận lặp (double click / thử lại) mà không ghi trùng sự kiện. */
function sameShellConfirmation(current: OrderShellState | null, next: OrderShellState): boolean {
  return current !== null && current.status === next.status && (current.note ?? '') === (next.note ?? '') &&
    JSON.stringify(current.buybacks) === JSON.stringify(next.buybacks)
}

function termsOf(order: OrderDetail) {
  const customer: Customer | undefined = getOrderStore().customers.find((item) => item.id === order.customer.id)
  return { group: order.customer.group, paymentTermDays: customer?.paymentTermDays, debtPeriodDays: customer?.debtPeriodDays }
}

/** Ghi đơn đã đổi vào kho, tính lại tổng/nợ/trạng thái thanh toán và các trường tóm tắt cho danh sách. */
function replace(updated: OrderDetail): OrderDetail {
  const items = getStore()
  const next: OrderDetail = {
    ...refreshOrderAmounts(updated, termsOf(updated)),
    shellStatus: updated.shell?.status ?? null,
  }
  items[items.findIndex((item) => item.id === updated.id)] = next
  return next
}

function actorOf(viewer: OrderViewer): StaffRef {
  return findMockStaffById(viewer.id) ?? MOCK_STAFF.admin
}

function requireDraft(order: OrderDetail, action: string): void {
  if (order.status !== 'NHAP') throw conflict('ORDER_NOT_DRAFT', `Chỉ đơn nháp mới ${action} được.`)
}

/** Thêm revision khi tổng tiền đổi; lịch sử không bị ghi đè. */
function withRevision(order: OrderDetail, total: number, actor: StaffRef, at: string): OrderDetail['revisions'] {
  if (order.revisions.at(-1)?.totalAmount === total) return order.revisions
  return [...order.revisions, { revision: order.revisions.length + 1, at, by: actor, totalAmount: total, lines: order.lines }]
}

/** Thay đổi tồn khi hoàn thành: xuất bình đầy, nhập vỏ khách trả/bán lại, xuất vỏ rỗng bán thêm. */
function stockChangesOf(order: Pick<OrderDetail, 'lines' | 'shell'>): OrderStockChange[] {
  const { products } = getOrderStore()
  const changes = new Map<string, OrderStockChange>()
  const add = (line: OrderLine | undefined, full: number, empty: number) => {
    const product = line ? productOfLine(line, products) : undefined
    if (!product) return
    const change = changes.get(product.id) ?? { productId: product.id, fullDelta: 0, emptyDelta: 0 }
    change.fullDelta += full
    if (product.hasContainer) change.emptyDelta += empty
    changes.set(product.id, change)
  }
  for (const line of order.lines) add(line, -line.quantity, 0)
  for (const item of order.shell?.allocations ?? []) {
    const line = order.lines.find((entry) => (item.lineId ? entry.id === item.lineId : entry.shell?.size === item.size))
    const ordered = item.lineId ? (line?.quantity ?? 0) : order.lines.reduce((sum, entry) => sum + (entry.shell?.size === item.size ? entry.quantity : 0), 0)
    add(line, 0, item.exchange - Math.max(0, item.buy - ordered))
  }
  for (const item of order.shell?.buybacks ?? []) add(order.lines.find((line) => line.shell?.size === item.size), 0, item.quantity)
  return [...changes.values()]
}

const event = (order: OrderDetail, type: OrderEvent['type'], actor: StaffRef, at: string, description: string): OrderEvent => ({
  id: `${order.id}-e${order.events.length + 1}-${type}`, type, at, actor, description,
})

/** Ảnh chụp danh sách đơn mock hiện tại; mock hóa đơn dùng để phản ánh đơn vừa hoàn thành/hủy trong phiên. */
export const getMockOrderSnapshot = (): readonly OrderDetail[] => getStore()

export const mockOrderService = {
  async list(query: OrderListQuery, viewer: OrderViewer) {
    await delay()
    requireViewer(viewer)
    // Đơn hủy chỉ hiện khi chủ cửa hàng lọc "Đã hủy".
    const showCancelled = hasRole(viewer, 'ADMIN') && query.status === 'HUY'
    const filtered = getStore().filter((order) => (order.status !== 'HUY' || showCancelled) && matches(order, query)).sort((a, b) => compare(a, b, query))
    const start = (query.page - 1) * query.pageSize
    return { items: filtered.slice(start, start + query.pageSize).map(toSummary), total: filtered.length, page: query.page, pageSize: query.pageSize }
  },

  async get(orderId: string, viewer: OrderViewer) {
    await delay(260)
    return findVisible(orderId, viewer)
  },

  async getFilterOptions(viewer: OrderViewer) {
    await delay(120)
    requireViewer(viewer)
    return {
      sellers: MOCK_SELLER_KEYS.map((key) => MOCK_STAFF[key]),
      shippers: getOrderStore().deliveryPeople.map((person) => ({ ...person })),
    }
  },

  async assignShipper(orderId: string, input: AssignShipperInput, viewer: OrderViewer) {
    await delay(300)
    if (!canManage(viewer)) throw forbidden('Chỉ chủ cửa hàng hoặc quản lý được gán người giao.')
    const order = findVisible(orderId, viewer)
    requireDraft(order, 'gán người giao')
    const target = input.shipperId ? getOrderStore().deliveryPeople.find((item) => item.id === input.shipperId) : null
    if (input.shipperId && (!target || target.status !== 'DANG_LAM')) throw invalid('Chọn người giao đang làm việc.', { shipperId: 'Người giao không hợp lệ hoặc đã nghỉ.' })
    const now = new Date().toISOString()
    const actor = actorOf(viewer)
    // Ảnh chụp {id, fullName}: lịch sử đơn vẫn giữ tên kể cả khi người giao sau này ngừng hoạt động.
    const shipper: DeliveryPersonRef | null = target ? { id: target.id, fullName: target.fullName } : null
    const fulfillment = shipper ? 'GIAO_TAN_NOI' : order.fulfillment
    return replace({
      ...order,
      shipper,
      // Gán người giao = đơn giao tận nơi. Bỏ gán không đổi hình thức: đơn giao tận nơi vẫn chờ gán lại.
      fulfillment,
      deliveryAddress: fulfillment === 'GIAO_TAN_NOI' ? order.customerAddress : null,
      events: [...order.events, event(order, 'PHAN_CONG_GIAO', actor, now, shipper ? `Phân công người giao: ${shipper.fullName}` : 'Bỏ gán người giao')],
    })
  },

  /**
   * Nút "Vỏ": quản lý xác nhận đã thu / mượn vỏ / thu vỏ mới sau khi người giao về báo lại.
   * ĐỘC LẬP với xác nhận tiền: làm trước hay sau tiền đều được. Chỉ có một giới hạn an toàn: nếu đã có tiền thu và điều
   * chỉnh vỏ làm tổng phải thu thấp hơn số đã thu thì thao tác bị từ chối, đơn giữ nguyên.
   * OPEN QUESTION: tiền thu dư (đã thu nhiều hơn tổng sau điều chỉnh vỏ) xử lý thế nào (hoàn tiền, ghi có, giữ làm số dư)
   * chưa được chủ dự án chốt, nên hệ thống không tự hoàn, không tự ghi có và không đổi khoản đã thu.
   */
  async confirmShell(orderId: string, input: ConfirmShellInput, viewer: OrderViewer) {
    await delay(400)
    if (!canManage(viewer)) throw forbidden('Chỉ chủ cửa hàng hoặc quản lý được xác nhận vỏ.')
    const order = findVisible(orderId, viewer)
    requireDraft(order, 'xác nhận vỏ')
    if (!order.shell) throw conflict('ORDER_HAS_NO_SHELL', 'Đơn này không có hàng kèm vỏ.')
    if ((order.shell.returnedQuantity ?? 0) > 0) throw conflict('SHELL_ALREADY_RETURNED', 'Đã có vỏ mượn được trả lại nên không đổi cách chia vỏ nữa.')
    const now = new Date().toISOString()
    const actor = actorOf(viewer)
    const result = buildShellConfirmation(input, {
      orderId: order.id, lines: order.lines, pricing: getOrderStore().config.shellPricing, customerGroup: order.customer.group, now, by: actor,
    })
    if (!result.ok) throw invalid(result.message)
    // Bấm lặp / thử lại với cùng lựa chọn: giữ nguyên, không ghi trùng điều chỉnh hay sự kiện.
    if (sameShellConfirmation(order.shell, result.state)) return order
    // Giới hạn an toàn (mục 7): phần điều chỉnh vỏ KHÔNG phải thu mua (đổi/mượn bỏ tiền vỏ) không được làm tổng đơn thấp hơn số đã thu
    // hoặc thấp hơn 0. Tiền thu mua vỏ là ngoại lệ (mục 9): cửa hàng vẫn thu vỏ và trả khách phần chênh.
    const baseTotal = order.goodsAmount + order.shellChargeAmount + result.baseAdjustmentTotal
    if (baseTotal < 0 || order.paidAmount > baseTotal) {
      throw conflict(
        'SHELL_ADJUSTMENT_EXCEEDS_PAID',
        `Không thể xác nhận vỏ theo lựa chọn này: tổng đơn sau khi bỏ tiền vỏ là ${formatVnd(Math.max(0, baseTotal))}, thấp hơn số đã thu ${formatVnd(order.paidAmount)}. Hệ thống không tự hoàn hay ghi có; cách xử lý tiền thu dư chưa được chủ cửa hàng chốt (OPEN QUESTION).`,
      )
    }
    return replace({
      ...order,
      shell: result.state,
      shellAdjustments: result.adjustments,
      revisions: withRevision(order, Math.max(0, baseTotal + result.adjustments.filter((item) => item.kind === 'TRU_THU_MUA_VO').reduce((sum, item) => sum + item.amount, 0)), actor, now),
      events: [...order.events, event(order, 'XAC_NHAN_VO', actor, now, describeShellEvent(result.state.status, result.adjustments.reduce((sum, item) => sum + item.amount, 0)))],
    })
  },

  /** Thu lại vỏ khách đang mượn, làm được cả sau khi đơn đã hoàn thành. */
  async returnShell(orderId: string, quantity: number, viewer: OrderViewer) {
    await delay(400)
    if (!canManage(viewer)) throw forbidden('Chỉ chủ cửa hàng hoặc quản lý được thu hồi vỏ.')
    const order = findVisible(orderId, viewer)
    if (order.status === 'HUY' || !order.shell || order.shell.borrowedQuantity <= 0) throw conflict('ORDER_NOT_BORROWING', 'Đơn này không có vỏ đang mượn.')
    const returned = order.shell.returnedQuantity ?? 0
    const outstanding = order.shell.borrowedQuantity - returned
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > outstanding) throw invalid(`Nhập số vỏ từ 1 đến ${outstanding}.`)
    const now = new Date().toISOString()
    return replace({
      ...order,
      shell: { ...order.shell, returnedQuantity: returned + quantity },
      events: [...order.events, event(order, 'XAC_NHAN_VO', actorOf(viewer), now, `Thu hồi ${quantity} vỏ mượn`)],
    })
  },

  /** Nút xác nhận tiền: nhập số tiền người giao mang về (0 = chưa đưa). Phần thiếu thành công nợ. Chỉ tiền mặt. Độc lập với xác nhận vỏ. */
  async confirmPayment(orderId: string, input: ConfirmPaymentInput, viewer: OrderViewer) {
    await delay(400)
    if (!canManage(viewer)) throw forbidden('Chỉ chủ cửa hàng hoặc quản lý được xác nhận tiền.')
    const order = findVisible(orderId, viewer)
    requireDraft(order, 'xác nhận tiền')
    // Không bắt buộc xác nhận vỏ trước: số tiền được kiểm tra theo tổng còn phải thu TẠI THỜI ĐIỂM xác nhận.
    // Bấm lặp / thử lại bị từ chối ở đây nên không bao giờ sinh khoản thu hay nợ trùng.
    if (order.paymentConfirmedAt) throw conflict('PAYMENT_ALREADY_CONFIRMED', 'Đơn này đã được xác nhận tiền.')
    if (!Number.isInteger(input.amount) || input.amount < 0) throw invalid('Số tiền phải là số nguyên không âm.', { amount: 'Nhập số tiền từ 0 trở lên.' })
    if (input.amount > order.totalAmount) throw invalid('Số tiền vượt quá tổng đơn.', { amount: `Không được vượt ${formatVnd(order.totalAmount)}.` })
    const now = new Date().toISOString()
    const actor = actorOf(viewer)
    const payments = input.amount > 0
      ? [...order.payments, { id: `${order.id}-p${order.payments.length + 1}`, paidAt: now, amount: input.amount, method: 'Tiền mặt', receivedBy: actor, note: order.shipper ? `${order.shipper.fullName} thu khi giao, quản lý nhập` : undefined }]
      : order.payments
    const description = input.amount > 0
      ? `Xác nhận thu ${formatVnd(input.amount)} (Tiền mặt)${input.amount < order.totalAmount ? `, còn nợ ${formatVnd(order.totalAmount - input.amount)}` : ''}`
      : 'Xác nhận chưa thu đồng nào, khách nợ toàn bộ'
    return replace({ ...order, payments, paymentConfirmedAt: now, events: [...order.events, event(order, 'THANH_TOAN', actor, now, description)] })
  },

  /**
   * Nút "Trả khách": quản lý xác nhận cửa hàng đã trả lại phần tiền chênh khi tiền thu mua vỏ lớn hơn số khách phải trả.
   * Là khoản riêng: không phải payment âm, không phải công nợ, không phải tiền cọc (không vào tab Cọc vỏ/Hoàn cọc).
   * Bấm lặp bị từ chối nên không ghi trùng.
   */
  async confirmStorePayout(orderId: string, viewer: OrderViewer) {
    await delay(300)
    if (!canManage(viewer)) throw forbidden('Chỉ chủ cửa hàng hoặc quản lý được xác nhận trả tiền cho khách.')
    const order = findVisible(orderId, viewer)
    requireDraft(order, 'xác nhận trả tiền cho khách')
    if (order.storePayoutAmount <= 0) throw conflict('NO_PAYOUT_DUE', 'Đơn này không có khoản nào phải trả lại khách.')
    if (order.storePayout) throw conflict('PAYOUT_ALREADY_CONFIRMED', 'Đã xác nhận trả tiền cho khách.')
    const now = new Date().toISOString()
    const actor = actorOf(viewer)
    return replace({
      ...order,
      storePayout: { confirmedAmount: order.storePayoutAmount, confirmedAt: now, confirmedBy: actor },
      events: [...order.events, event(order, 'TRA_TIEN_KHACH', actor, now, `Xác nhận đã trả khách ${formatVnd(order.storePayoutAmount)} (tiền thu mua vỏ)`)],
    })
  },

  /** Chuyển đơn nháp sang hoàn thành khi tiền và vỏ đã xác nhận đủ; hóa đơn tạm tính thành hóa đơn chính thức. */
  async complete(orderId: string, viewer: OrderViewer) {
    await delay(500)
    if (!canManage(viewer)) throw forbidden('Chỉ chủ cửa hàng hoặc quản lý được hoàn thành đơn.')
    const order = findVisible(orderId, viewer)
    if (order.status !== 'NHAP') {
      throw conflict('ORDER_NOT_DRAFT', 'Chỉ đơn nháp mới hoàn thành được.')
    }
    if (order.shell?.status === 'CHUA_XAC_NHAN') throw conflict('SHELL_NOT_CONFIRMED', 'Chưa xác nhận vỏ cho đơn này.')
    if (!order.paymentConfirmedAt) throw conflict('PAYMENT_NOT_CONFIRMED', 'Chưa xác nhận tiền cho đơn này.')
    if (order.storePayoutAmount > 0 && !order.storePayout) throw conflict('PAYOUT_NOT_CONFIRMED', `Chưa xác nhận đã trả khách ${formatVnd(order.storePayoutAmount)} (tiền thu mua vỏ).`)
    const now = new Date().toISOString()
    const actor = actorOf(viewer)
    if (order.invoice) throw conflict('INVOICE_ALREADY_ISSUED', 'Đơn này đã có hóa đơn chính thức.')
    const invoiceNumber = order.invoiceNumber
    applyOrderStock(order.code, stockChangesOf(order))
    return replace({
      ...order,
      status: 'HOAN_THANH',
      invoice: { id: `inv-${order.id}`, number: invoiceNumber, issuedAt: now },
      events: [...order.events, event(order, 'HOAN_THANH', actor, now, `Hoàn thành đơn, phát hành hóa đơn chính thức ${invoiceNumber}`)],
    })
  },

  /** Chỉ "Xóa nháp". Đơn đã hoàn thành khóa hẳn. */
  async cancel(orderId: string, input: CancelOrderInput, viewer: OrderViewer) {
    await delay(500)
    if (!canManage(viewer)) throw forbidden('Chỉ chủ cửa hàng hoặc quản lý được xóa đơn nháp.')
    requireViewer(viewer)
    const order = getStore().find((item) => item.id === orderId)
    if (!order) throw new ApiError({ status: 404, code: 'ORDER_NOT_FOUND', message: 'Không tìm thấy đơn hàng.' })
    if (order.status === 'HUY') throw conflict('ORDER_ALREADY_CANCELLED', 'Đơn này đã được hủy.')
    requireDraft(order, 'xóa')
    const reason = input.reason.trim()
    const now = new Date().toISOString()
    const actor = actorOf(viewer)
    return replace({
      ...order,
      status: 'HUY',
      cancellation: { reason, cancelledAt: now, cancelledBy: actor, cancelledFrom: 'NHAP' },
      events: [...order.events, event(order, 'HUY', actor, now, reason ? `Xóa đơn nháp: ${reason}` : 'Xóa đơn nháp')],
    })
  },

  /** Sửa đơn nháp. Giữ số hóa đơn; dòng cùng sản phẩm giữ giá đã chụp; vỏ phải xác nhận lại. */
  async updateDraft(orderId: string, request: CreateDraftOrderRequest, viewer: OrderViewer) {
    await delay(300)
    const order = findVisible(orderId, viewer)
    requireDraft(order, 'sửa')
    if (order.paymentConfirmedAt) throw conflict('PAYMENT_ALREADY_CONFIRMED', 'Đơn đã xác nhận tiền nên không sửa được.')
    const store = getOrderStore()
    const customer = store.customers.find((item) => item.id === request.customerId)
    if (!customer) throw invalid('Không tìm thấy khách hàng.')
    if (request.lines.length === 0) throw invalid('Thêm ít nhất một sản phẩm.')
    for (const line of request.lines) {
      const product = store.products.find((item) => item.id === line.productId)
      const count = line.shellCount ?? 0
      if (!product) throw invalid('Không tìm thấy sản phẩm.')
      if (!Number.isInteger(line.quantity) || line.quantity < 1 || !Number.isInteger(count) || count < 0) throw invalid('Số lượng không hợp lệ.')
      if (line.quantity > product.stockFull) throw conflict('INSUFFICIENT_STOCK', `${product.name}: chỉ còn ${product.stockFull} ${product.unit}.`)
    }
    const shipper = requireShipper(request)
    const fresh = buildOrderLines(customer, store.products, request.lines.map((line) => ({ product: line.productId, qty: line.quantity })), store.config.shellPricing, order.id, getVietnamDateKey())
    const lines = withShellCounts(fresh.map((line) => {
      const old = order.lines.find((item) => productOfLine(item, store.products)?.id === line.productId)
      return old && customer.id === order.customer.id
        ? { ...line, unitPrice: old.unitPrice, priceSource: old.priceSource, lineAmount: old.unitPrice * line.quantity, shell: old.shell ? { size: old.shell.size, chargePerUnit: old.shell.chargePerUnit } : null }
        : line
    }), request.lines)
    const now = new Date().toISOString()
    const actor = actorOf(viewer)
    const goodsAmount = lines.reduce((sum, line) => sum + line.lineAmount - line.discountAmount, 0)
    const shellChargeAmount = shellChargeOf(lines)
    const shellQuantity = shellQuantityOf(lines)
    const fulfillment = request.deliveryMode === 'DELIVERY' ? 'GIAO_TAN_NOI' as const : 'TAI_CUA_HANG' as const
    const next: OrderDetail = {
      ...order,
      customer: { id: customer.id, name: customer.name, phone: customer.phone, group: customer.group },
      customerAddress: customer.address ?? '',
      lines, goodsAmount, shellChargeAmount, shellQuantity,
      subtotalAmount: lines.reduce((sum, line) => sum + line.lineAmount, 0),
      itemsSummary: summarizeLines(lines),
      shell: shellQuantity > 0 ? { status: 'CHUA_XAC_NHAN', quantity: shellQuantity, confirmedAt: null, confirmedBy: null, allocations: [], borrowedQuantity: 0, buybacks: [] } : null,
      shellAdjustments: [],
      fulfillment,
      shipper,
      deliveryAddress: fulfillment === 'GIAO_TAN_NOI' ? (customer.address ?? null) : null,
      note: request.note.trim() || undefined,
      events: [...order.events, event(order, 'SUA_DON', actor, now, 'Sửa đơn nháp')],
    }
    return replace({ ...next, revisions: withRevision(next, goodsAmount + shellChargeAmount, actor, now) })
  },

  /** Hộp "Xác nhận": kiểm tra hết rồi mới ghi vỏ, tiền, tồn và hóa đơn trong một bước. */
  async confirmOrder(orderId: string, input: ConfirmOrderInput, viewer: OrderViewer) {
    await delay(400)
    if (!canManage(viewer)) throw forbidden('Chỉ chủ cửa hàng hoặc quản lý được xác nhận đơn.')
    const order = findVisible(orderId, viewer)
    requireDraft(order, 'xác nhận')
    const store = getOrderStore()
    const shortages = findShortages(order.lines, store.products)
    if (shortages.length > 0 && !input.approveShortage) throw conflict('INSUFFICIENT_STOCK', 'Tồn kho không đủ. Cần duyệt giảm số lượng trước khi xác nhận.')
    const { kept, rest } = splitByShortage(order.lines, shortages)
    if (kept.length === 0) throw conflict('INSUFFICIENT_STOCK', 'Kho đã hết toàn bộ hàng của đơn này.')
    const now = new Date().toISOString()
    const actor = actorOf(viewer)
    const result = planConfirmation(order, kept, input.shell, { pricing: store.config.shellPricing, now, by: actor })
    if (!result.ok) throw invalid(result.message)
    const plan: ConfirmPlan = result.plan
    const paid = order.payments.reduce((sum, item) => sum + item.amount, 0)
    if (paid > plan.total + plan.payout) throw conflict('SHELL_ADJUSTMENT_EXCEEDS_PAID', 'Tổng đơn thấp hơn số tiền đã thu.')
    const already = order.paymentConfirmedAt !== null
    const amount = already ? 0 : (input.amount ?? Number.NaN)
    if (!Number.isInteger(amount) || amount < 0) throw invalid('Số tiền phải là số nguyên không âm.')
    if (!already && amount > plan.total) throw invalid(`Không được vượt ${formatVnd(plan.total)}.`)
    const owing = !already && amount < plan.total
    const today = getVietnamDateKey()
    if (owing && order.customer.group === 'VANG_LAI') {
      throw conflict('DEBT_NOT_ALLOWED', 'Khách vãng lai không được mua nợ.')
    }
    const customerRecord = store.customers.find((item) => item.id === order.customer.id)
    const isMonthlyCycle = customerRecord?.debtMode === 'THEO_KY' && customerRecord.group !== 'VANG_LAI'
    const resolvedDueDate = owing ? (isMonthlyCycle ? endOfMonthKey(today) : input.debtDueDate) : null
    if (owing && (!resolvedDueDate || !/^\d{4}-\d{2}-\d{2}$/.test(resolvedDueDate) || resolvedDueDate < today)) {
      throw invalid('Chọn ngày hẹn thanh toán từ hôm nay trở đi.')
    }
    const payoutDue = plan.payout > 0 && order.storePayout?.confirmedAmount !== plan.payout
    if (payoutDue && !input.payoutConfirmed) throw conflict('PAYOUT_NOT_CONFIRMED', `Xác nhận đã trả khách ${formatVnd(plan.payout)}.`)

    // Từ đây mới ghi. Ghi tồn trước vì là bước duy nhất còn có thể bị từ chối.
    applyOrderStock(order.code, stockChangesOf({ lines: plan.lines, shell: plan.shell }))
    const supplement = rest.length > 0
      ? createDraftOrder(store, {
          customerId: order.customer.id, lines: [], prebuiltLines: rest, shipper: order.shipper, creator: actor,
          deliveryMode: order.fulfillment === 'GIAO_TAN_NOI' ? 'DELIVERY' : 'PICKUP',
          supplementOf: { orderId: order.id, invoiceNumber: order.invoiceNumber },
        })
      : null
    const next: OrderDetail = {
      ...order,
      status: 'HOAN_THANH',
      lines: plan.lines,
      itemsSummary: summarizeLines(plan.lines),
      shellQuantity: shellQuantityOf(plan.lines),
      subtotalAmount: plan.lines.reduce((sum, line) => sum + line.lineAmount, 0),
      goodsAmount: plan.goodsAmount,
      shellChargeAmount: plan.shellChargeAmount,
      shell: plan.shell,
      shellAdjustments: plan.adjustments,
      payments: amount > 0
        ? [...order.payments, { id: `${order.id}-p${order.payments.length + 1}`, paidAt: now, amount, method: 'Tiền mặt', receivedBy: actor }]
        : order.payments,
      paymentConfirmedAt: order.paymentConfirmedAt ?? now,
      storePayout: plan.payout > 0 ? { confirmedAmount: plan.payout, confirmedAt: now, confirmedBy: actor } : null,
      debtDueDate: owing && resolvedDueDate ? `${resolvedDueDate}T00:00:00+07:00` : order.debtDueDate,
      debtDueDateChosen: (owing && !isMonthlyCycle) || order.debtDueDateChosen,
      invoice: { id: `inv-${order.id}`, number: order.invoiceNumber, issuedAt: now },
      events: [...order.events, event(order, 'HOAN_THANH', actor, now, `Xác nhận đơn: thu ${formatVnd(paid + amount)}, hóa đơn chính thức ${order.invoiceNumber}${shortages.length > 0 && input.shortageReason ? ` (duyệt giảm tồn: ${input.shortageReason.trim()})` : ''}`)],
    }
    return { order: replace({ ...next, revisions: withRevision(next, plan.total, actor, now) }), supplement }
  },
}

/** Giao tận nơi bắt buộc có người giao đang làm việc; tại quầy không cần. */
export function requireShipper(request: Pick<CreateDraftOrderRequest, 'deliveryMode' | 'shipperId'>): DeliveryPersonRef | null {
  if (request.deliveryMode !== 'DELIVERY') return null
  const person = getOrderStore().deliveryPeople.find((item) => item.id === request.shipperId && item.status === 'DANG_LAM')
  if (!person) throw invalid('Giao tận nơi phải chọn người giao.', { shipperId: 'Chọn người giao.' })
  return { id: person.id, fullName: person.fullName }
}
