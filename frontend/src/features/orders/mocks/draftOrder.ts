import { toVietnamDateKey } from '../../../shared/utils/format'
import { MOCK_STAFF } from '../../../shared/mocks/mockDirectory'
import { refreshOrderAmounts } from '../lib/orderAmounts'
import { shellQuantityOf } from '../lib/shellPricing'
import type { OrderDetail, StaffRef } from '../types'
import { buildOrderLines, shellChargeOf, summarizeLines } from './mockOrders'
import type { OrderStore } from './orderStore'

interface DraftOrderInput {
  customerId: string
  lines: readonly { productId: string; quantity: number }[]
  shipperId: string | null
  note?: string
  creator?: StaffRef
  now?: number
}

/**
 * Tạo đơn nháp mới: tính sẵn tiền gas + tiền vỏ, chưa thanh toán, chưa xác nhận vỏ, chưa có nợ.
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

  const lines = buildOrderLines(customer, store.products, input.lines.map((line) => ({ product: line.productId, qty: line.quantity })), store.config.shellPricing, id, dateKey)
  const shipperRef = input.shipperId ? store.shippers.find((item) => item.id === input.shipperId && item.status === 'DANG_LAM') : undefined
  const shipper: StaffRef | null = shipperRef ? { id: shipperRef.id, fullName: shipperRef.fullName } : null
  const shellQuantity = shellQuantityOf(lines)
  const goodsAmount = lines.reduce((sum, line) => sum + line.lineAmount - line.discountAmount, 0)

  const order: OrderDetail = refreshOrderAmounts({
    id, code, createdAt,
    customer: { id: customer.id, name: customer.name, phone: customer.phone, group: customer.group },
    itemsSummary: summarizeLines(lines),
    shellStatus: shellQuantity > 0 ? 'CHUA_XAC_NHAN' : null,
    shellQuantity,
    totalAmount: 0, paidAmount: 0, debtAmount: 0,
    seller: creator,
    shipper,
    fulfillment: shipper ? 'GIAO_TAN_NOI' : 'TAI_CUA_HANG',
    status: 'NHAP',
    paymentStatus: null,
    paymentConfirmedAt: null,
    customerAddress: customer.address ?? '',
    deliveryAddress: shipper ? (customer.address ?? null) : null,
    note: input.note,
    lines,
    subtotalAmount: lines.reduce((sum, line) => sum + line.lineAmount, 0),
    goodsAmount,
    discountAmount: 0,
    shellChargeAmount: shellChargeOf(lines),
    shell: shellQuantity > 0 ? { status: 'CHUA_XAC_NHAN', quantity: shellQuantity, confirmedAt: null, confirmedBy: null, buybacks: [] } : null,
    shellAdjustments: [],
    payments: [],
    debtDueDate: null,
    debtPeriodDays: null,
    invoice: null,
    cancellation: null,
    events: [
      { id: `${id}-e1`, type: 'TAO_DON', at: createdAt, actor: creator, description: `Tạo đơn nháp ${code} (tính sẵn tiền gas + tiền vỏ)` },
      ...(shipper ? [{ id: `${id}-e2`, type: 'PHAN_CONG_GIAO' as const, at: createdAt, actor: creator, description: `Phân công người giao: ${shipper.fullName}` }] : []),
    ],
  }, { group: customer.group, paymentTermDays: customer.paymentTermDays, debtPeriodDays: customer.debtPeriodDays })

  store.orders.push(order)
  return order
}
