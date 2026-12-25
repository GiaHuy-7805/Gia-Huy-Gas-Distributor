import { toVietnamDateKey } from '../../../shared/utils/format'
import { MOCK_STAFF } from '../../../shared/mocks/mockDirectory'
import { refreshOrderAmounts } from '../lib/orderAmounts'
import { shellQuantityOf } from '../lib/shellPricing'
import type { DeliveryMode, DeliveryPersonRef, FulfillmentType, OrderDetail, OrderLine, StaffRef } from '../types'
import { buildOrderLines, nextInvoiceNumber, shellChargeOf, summarizeLines } from './mockOrders'
import type { OrderStore } from './orderStore'

interface DraftOrderInput {
  customerId: string
  lines: readonly { productId: string; quantity: number; shellCount?: number }[]
  /** Mặc định tại quầy. Giao tận nơi: đơn chưa có người giao cho tới khi quản lý gán ở Danh sách đơn. */
  deliveryMode?: DeliveryMode
  note?: string
  creator?: StaffRef
  now?: number
  shipper?: DeliveryPersonRef | null
  supplementOf?: OrderDetail['supplementOf']
  /** Dòng đã chụp giá sẵn (đơn bổ sung). */
  prebuiltLines?: readonly OrderLine[]
}

/** Gắn số "Vỏ kèm theo" vào dòng gas; bỏ trống giữ hành vi cũ (tính vỏ cho mọi bình). */
export function withShellCounts(lines: readonly OrderLine[], specs: readonly { shellCount?: number }[]): OrderLine[] {
  return lines.map((line, index) => {
    const count = specs[index]?.shellCount
    return line.shell && count !== undefined ? { ...line, shell: { ...line.shell, soldQuantity: count } } : line
  })
}

/**
 * Tạo đơn nháp mới: tính sẵn tiền gas + tiền vỏ bán (snapshot giá tại thời điểm tạo), chưa thanh toán (paidAmount = 0,
 * paymentConfirmedAt = null), chưa xác nhận vỏ, chưa có nợ, chưa có hóa đơn chính thức (invoice = null).
 * Đơn được thêm vào kho chung nên Danh sách đơn thấy ngay.
 */
export function createDraftOrder(store: OrderStore, input: DraftOrderInput): OrderDetail {
  const customer = store.customers.find((item) => item.id === input.customerId)
  if (!customer) throw new Error(`Mock: không có khách ${input.customerId}`)
  const nowMs = input.now ?? Date.now()
  const createdAt = new Date(nowMs).toISOString()
  const dateKey = toVietnamDateKey(nowMs) ?? ''
  const dayKey = dateKey.replaceAll('-', '').slice(2)
  const seq = store.orders.filter((order) => order.code.startsWith(`DH-${dayKey}-`)).length + 1
  const code = `DH-${dayKey}-${String(seq).padStart(3, '0')}`
  const id = `ord-${dayKey}-${seq}`
  const creator = input.creator ?? MOCK_STAFF.manager

  const lines = input.prebuiltLines
    ? input.prebuiltLines.map((line, index) => ({ ...line, id: `${id}-l${index + 1}` }))
    : withShellCounts(buildOrderLines(customer, store.products, input.lines.map((line) => ({ product: line.productId, qty: line.quantity })), store.config.shellPricing, id, dateKey), input.lines)
  const fulfillment: FulfillmentType = input.deliveryMode === 'DELIVERY' ? 'GIAO_TAN_NOI' : 'TAI_CUA_HANG'
  const shellQuantity = shellQuantityOf(lines)
  const goodsAmount = lines.reduce((sum, line) => sum + line.lineAmount - line.discountAmount, 0)

  const order: OrderDetail = refreshOrderAmounts({
    id, code, createdAt,
    customer: { id: customer.id, name: customer.name, phone: customer.phone, group: customer.group },
    itemsSummary: summarizeLines(lines),
    shellStatus: shellQuantity > 0 ? 'CHUA_XAC_NHAN' : null,
    shellQuantity,
    totalAmount: 0, paidAmount: 0, debtAmount: 0, storePayoutAmount: 0, storePayoutConfirmedAt: null,
    seller: creator,
    shipper: input.shipper ?? null,
    fulfillment,
    status: 'NHAP',
    paymentStatus: null,
    paymentConfirmedAt: null,
    customerAddress: customer.address ?? '',
    deliveryAddress: fulfillment === 'GIAO_TAN_NOI' ? (customer.address ?? null) : null,
    note: input.note,
    lines,
    subtotalAmount: lines.reduce((sum, line) => sum + line.lineAmount, 0),
    goodsAmount,
    discountAmount: 0,
    shellChargeAmount: shellChargeOf(lines),
    shell: shellQuantity > 0 ? { status: 'CHUA_XAC_NHAN', quantity: shellQuantity, confirmedAt: null, confirmedBy: null, allocations: [], borrowedQuantity: 0, buybacks: [] } : null,
    shellAdjustments: [],
    storePayout: null,
    payments: [],
    debtDueDate: null,
    debtPeriodDays: null,
    invoiceNumber: nextInvoiceNumber(store.orders, dateKey),
    revisions: [{ revision: 1, at: createdAt, by: creator, totalAmount: goodsAmount + shellChargeOf(lines), lines }],
    supplementOf: input.supplementOf,
    invoice: null,
    cancellation: null,
    events: [
      { id: `${id}-e1`, type: 'TAO_DON', at: createdAt, actor: creator, description: `Tạo đơn nháp ${code} (tính sẵn tiền gas + tiền vỏ)` },
    ],
  }, { group: customer.group, paymentTermDays: customer.paymentTermDays, debtPeriodDays: customer.debtPeriodDays })

  store.orders.push(order)
  return order
}
