import { ApiError } from '../../../shared/api/ApiError'
import { formatVnd } from '../../../shared/utils/format'
import { refreshOrderAmounts } from '../lib/orderAmounts'
import { getOrderStore } from '../mocks/orderStore'
import type { OrderDetail, OrderPayment, StaffRef } from '../types'

/**
 * THU NỢ SAU KHI QUẢN LÝ ĐÃ XÁC NHẬN TIỀN (cross-scope đã được Coordinator duyệt cho Task 04A; file mới duy nhất trong `orders/`).
 *
 * Trước đây chỉ có `confirmPayment` (một lần, trên đơn nháp). File này thêm đường duy nhất để GHI THÊM một lần thu vào
 * đơn đã có nợ, kể cả đơn đã hoàn thành: cộng vào `payments` của đơn trong kho chuẩn `getOrderStore()` rồi tính lại
 * tổng/đã thu/nợ/trạng thái thanh toán bằng `refreshOrderAmounts`, nên Đơn hàng, Khách hàng, Công nợ cùng thấy một số.
 *
 * Ràng buộc:
 *  - Chỉ tiền mặt (chuyển khoản để giai đoạn sau).
 *  - Không thu quá số còn nợ của đơn; số tiền là số nguyên VND > 0.
 *  - Chống trùng: mỗi lần thu mang một `idempotencyKey`. Thử lại / bấm đúp với CÙNG khóa và CÙNG số tiền trả lại lần thu đã ghi
 *    (`replayed: true`), không ghi thêm. Cùng khóa nhưng khác số tiền hoặc khác đơn bị từ chối.
 *    Khóa được suy ra từ chính `payments` của đơn (id xác định), nên đặt lại kho (`resetOrderStore`) cũng xóa luôn "bộ nhớ" chống trùng.
 *  - Không đổi bất kỳ trường nào khác của đơn (trạng thái, hóa đơn, vỏ, người giao...).
 */

/** Tiền tố id của lần thu nợ, để phân biệt với lần thu lúc xác nhận tiền (`<orderId>-p<n>`). */
const DEBT_PAYMENT_ID_MARKER = '-dp-'

export interface DebtPaymentInput {
  orderId: string
  /** Số nguyên VND, > 0, không vượt số còn nợ của đơn. */
  amount: number
  /** Thời điểm thu, ISO-8601. */
  paidAt: string
  /** Khóa chống trùng do nơi gọi tạo một lần cho mỗi ý định thu (ví dụ mỗi lần mở hộp thoại thu nợ). */
  idempotencyKey: string
  receivedBy: StaffRef
  note?: string
}

export interface DebtPaymentResult {
  order: OrderDetail
  payment: OrderPayment
  /** `true` khi khóa này đã được ghi từ trước: không ghi thêm, trả lại đúng lần thu cũ. */
  replayed: boolean
}

const invalid = (message: string, fieldErrors?: Record<string, string>) =>
  new ApiError({ status: 400, code: 'VALIDATION_ERROR', message, ...(fieldErrors ? { fieldErrors } : {}) })
const conflict = (code: string, message: string) => new ApiError({ status: 409, code, message })

/** Lần thu này là thu nợ (không phải lần thu lúc xác nhận tiền)? */
export function isDebtPayment(payment: Pick<OrderPayment, 'id'>): boolean {
  return payment.id.includes(DEBT_PAYMENT_ID_MARKER)
}

/** Id xác định của lần thu nợ theo đơn + khóa chống trùng. Khóa được làm sạch để an toàn làm một phần của id. */
export function debtPaymentId(orderId: string, idempotencyKey: string): string {
  return `${orderId}${DEBT_PAYMENT_ID_MARKER}${idempotencyKey.replace(/[^A-Za-z0-9_-]/g, '_')}`
}

function termsOf(order: OrderDetail) {
  const customer = getOrderStore().customers.find((item) => item.id === order.customer.id)
  return { group: order.customer.group, paymentTermDays: customer?.paymentTermDays, debtPeriodDays: customer?.debtPeriodDays }
}

/**
 * Ghi một lần thu nợ vào đơn. Đồng bộ (không độ trễ) để hai lần gọi liên tiếp cùng khóa chắc chắn chỉ ghi một lần.
 * Ném `ApiError` (400/404/409) khi vi phạm ràng buộc; khi lỗi không ghi gì.
 */
export function recordDebtPayment(input: DebtPaymentInput): DebtPaymentResult {
  const orders = getOrderStore().orders
  const index = orders.findIndex((item) => item.id === input.orderId)
  const order = orders[index]
  if (!order) throw new ApiError({ status: 404, code: 'ORDER_NOT_FOUND', message: 'Không tìm thấy đơn hàng.' })
  if (input.idempotencyKey.trim() === '') throw invalid('Thiếu khóa chống trùng cho lần thu nợ.')

  const paymentId = debtPaymentId(order.id, input.idempotencyKey)
  const existing = order.payments.find((item) => item.id === paymentId)
  if (existing) {
    if (existing.amount !== input.amount) {
      throw conflict('IDEMPOTENCY_KEY_REUSED', 'Khóa thu nợ này đã được dùng cho một lần thu khác số tiền.')
    }
    return { order, payment: existing, replayed: true }
  }

  if (order.status === 'HUY') throw conflict('ORDER_CANCELLED', 'Đơn đã hủy nên không thu nợ được.')
  if (!order.paymentConfirmedAt) throw conflict('PAYMENT_NOT_CONFIRMED', 'Đơn chưa được xác nhận tiền nên chưa có công nợ để thu.')
  if (order.debtAmount <= 0) throw conflict('ORDER_HAS_NO_DEBT', 'Đơn này không còn nợ.')
  if (!Number.isInteger(input.amount) || input.amount <= 0) throw invalid('Số tiền thu phải là số nguyên lớn hơn 0.', { amount: 'Nhập số tiền thu lớn hơn 0.' })
  if (input.amount > order.debtAmount) {
    throw invalid('Số tiền thu vượt quá số còn nợ.', { amount: `Không được vượt ${formatVnd(order.debtAmount)}.` })
  }
  if (Number.isNaN(Date.parse(input.paidAt))) throw invalid('Thời điểm thu không hợp lệ.', { paidAt: 'Ngày thu không hợp lệ.' })

  const payment: OrderPayment = {
    id: paymentId,
    paidAt: input.paidAt,
    amount: input.amount,
    method: 'Tiền mặt',
    receivedBy: input.receivedBy,
    ...(input.note ? { note: input.note } : {}),
  }
  const remainingAfter = order.debtAmount - input.amount
  const event = {
    id: `${order.id}-e${order.events.length + 1}-THANH_TOAN`,
    type: 'THANH_TOAN' as const,
    at: input.paidAt,
    actor: input.receivedBy,
    description: `Thu nợ ${formatVnd(input.amount)} (Tiền mặt)${remainingAfter > 0 ? `, còn nợ ${formatVnd(remainingAfter)}` : ', tất toán nợ của đơn'}`,
  }
  const next: OrderDetail = {
    ...refreshOrderAmounts({ ...order, payments: [...order.payments, payment], events: [...order.events, event] }, termsOf(order)),
    shellStatus: order.shellStatus,
  }
  orders[index] = next

  // Task 06-D: cập nhật chuỗi thanh toán đầy đủ, đúng hạn để tự tăng ngưỡng số đơn nợ đồng thời.
  if (remainingAfter === 0) {
    const customer = getOrderStore().customers.find((item) => item.id === order.customer.id)
    if (customer && customer.group !== 'VANG_LAI') {
      const paidDay = input.paidAt.slice(0, 10)
      const dueDay = next.debtDueDate ? next.debtDueDate.slice(0, 10) : null
      const onTime = dueDay === null || paidDay <= dueDay
      if (onTime) {
        const streak = (customer.consecutiveFullOntimePayments ?? 0) + 1
        if (streak >= 2) {
          customer.concurrentDebtThreshold = (customer.concurrentDebtThreshold ?? 1) + 1
          customer.consecutiveFullOntimePayments = 0
        } else {
          customer.consecutiveFullOntimePayments = streak
        }
      } else {
        customer.consecutiveFullOntimePayments = 0
      }
    }
  }
  return { order: next, payment, replayed: false }
}
