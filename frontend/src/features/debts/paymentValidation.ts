import type { FieldErrors } from '../../shared/api/types'
import { isIsoDate } from '../../shared/utils/date'
import type { PaymentInput } from './types'

export interface PaymentFormValues {
  amount: number | null
  methodCode: string
  paidAt: string
  note: string
}

export const PAYMENT_NOTE_MAX = 500

interface PaymentContext {
  /** Số còn nợ của khoản đang thu. */
  remaining: number
  today: string
  earliestOrderDate: string
}

/**
 * Kiểm tra trước khi gửi. Không cho thu quá số còn nợ: khoản thanh toán gắn với đơn/kỳ cụ thể và phần còn lại
 * mới là nợ (BR-13); docs không có khái niệm thu dư/ghi có. Backend vẫn là nơi quyết định cuối cùng.
 */
export function validatePayment(values: PaymentFormValues, ctx: PaymentContext): { errors: FieldErrors; input: Omit<PaymentInput, 'idempotencyKey'> | null } {
  const errors: FieldErrors = {}

  if (values.amount === null || !Number.isInteger(values.amount) || values.amount <= 0) {
    errors.amount = 'Nhập số tiền thu lớn hơn 0.'
  } else if (values.amount > ctx.remaining) {
    errors.amount = 'Số tiền thu không được lớn hơn số còn nợ.'
  }

  if (values.methodCode === '') errors.methodCode = 'Chọn hình thức thanh toán.'

  if (!isIsoDate(values.paidAt)) errors.paidAt = 'Chọn ngày thu.'
  else if (values.paidAt > ctx.today) errors.paidAt = 'Ngày thu không được ở tương lai.'
  else if (values.paidAt < ctx.earliestOrderDate) errors.paidAt = 'Ngày thu không được trước ngày đơn sớm nhất của khoản nợ.'

  const note = values.note.trim()
  if (note.length > PAYMENT_NOTE_MAX) errors.note = `Ghi chú tối đa ${PAYMENT_NOTE_MAX} ký tự.`

  if (Object.keys(errors).length > 0 || values.amount === null) return { errors, input: null }
  return { errors, input: { amount: values.amount, methodCode: values.methodCode, paidAt: values.paidAt, note } }
}
