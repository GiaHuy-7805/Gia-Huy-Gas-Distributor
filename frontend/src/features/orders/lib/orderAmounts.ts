import type { OrderStatus, PaymentStatus, ShellAdjustment } from '../types'
import { sumAdjustments } from './shellPricing'

/** Tổng phải thu = tiền hàng + tiền vỏ tính sẵn + các khoản điều chỉnh tiền vỏ (âm). Không âm. */
export function orderTotalOf(parts: { goodsAmount: number; shellChargeAmount: number; shellAdjustments: readonly ShellAdjustment[] }): number {
  return Math.max(0, parts.goodsAmount + parts.shellChargeAmount + sumAdjustments(parts.shellAdjustments))
}

/**
 * Trạng thái thanh toán. Đơn mặc định "chưa thanh toán"; chỉ sau khi quản lý xác nhận tiền mới có
 * "trả một phần" hoặc "đã thanh toán". Đơn hủy không có trạng thái thanh toán.
 */
export function paymentStatusOf(status: OrderStatus, total: number, paid: number): PaymentStatus | null {
  if (status === 'HUY') return null
  if (paid >= total && paid > 0) return 'DA_THANH_TOAN'
  if (paid > 0) return 'TRA_MOT_PHAN'
  return total === 0 ? 'DA_THANH_TOAN' : 'CHUA_THANH_TOAN'
}

/** Nợ chỉ phát sinh khi quản lý đã xác nhận tiền mà khách còn thiếu; trước đó chưa phải nợ. */
export function debtOf(status: OrderStatus, total: number, paid: number, paymentConfirmedAt: string | null): number {
  if (status === 'HUY' || !paymentConfirmedAt) return 0
  return Math.max(0, total - paid)
}

const DAY_MS = 24 * 60 * 60 * 1000

interface DebtTerms {
  group: 'LE' | 'QUAN'
  /** QUAN: hạn thanh toán của từng đơn (ngày). */
  paymentTermDays?: number
  /** LE: kỳ thu nợ (ngày). */
  debtPeriodDays?: number
}

/**
 * Tính lại mọi số liệu suy ra của đơn (tổng, đã thu, nợ, trạng thái thanh toán, hạn nợ) từ dữ liệu gốc:
 * dòng hàng, khoản điều chỉnh tiền vỏ và các lần thu. Mock gọi hàm này sau mỗi thao tác để số liệu luôn khớp.
 */
export function refreshOrderAmounts<T extends OrderAmountsInput>(order: T, terms: DebtTerms): T {
  const totalAmount = orderTotalOf(order)
  const paidAmount = order.payments.reduce((sum, payment) => sum + payment.amount, 0)
  const debtAmount = debtOf(order.status, totalAmount, paidAmount, order.paymentConfirmedAt)
  const dueFromConfirm = order.paymentConfirmedAt ? Date.parse(order.paymentConfirmedAt) : Number.NaN
  return {
    ...order,
    totalAmount,
    paidAmount,
    debtAmount,
    paymentStatus: paymentStatusOf(order.status, totalAmount, paidAmount),
    debtDueDate:
      debtAmount > 0 && terms.group === 'QUAN' && Number.isFinite(dueFromConfirm)
        ? new Date(dueFromConfirm + (terms.paymentTermDays ?? 0) * DAY_MS).toISOString()
        : null,
    debtPeriodDays: terms.group === 'LE' ? (terms.debtPeriodDays ?? null) : null,
  }
}

interface OrderAmountsInput {
  status: OrderStatus
  goodsAmount: number
  shellChargeAmount: number
  shellAdjustments: readonly ShellAdjustment[]
  payments: readonly { amount: number }[]
  paymentConfirmedAt: string | null
  totalAmount: number
  paidAmount: number
  debtAmount: number
  paymentStatus: PaymentStatus | null
  debtDueDate: string | null
  debtPeriodDays: number | null
}
