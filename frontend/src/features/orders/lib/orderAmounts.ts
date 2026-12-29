import type { OrderDetail, OrderStatus, PaymentStatus, ShellAdjustment } from '../types'
import { sumAdjustments } from './shellPricing'

interface TotalParts { goodsAmount: number; shellChargeAmount: number; shellAdjustments: readonly ShellAdjustment[] }

export function rawOrderTotalOf(parts: TotalParts): number {
  return parts.goodsAmount + parts.shellChargeAmount + sumAdjustments(parts.shellAdjustments)
}

export function orderTotalOf(parts: TotalParts): number {
  return Math.max(0, rawOrderTotalOf(parts))
}

export function storePayoutOf(parts: TotalParts, paidAmount: number): number {
  return Math.max(0, paidAmount - rawOrderTotalOf(parts))
}

export function paymentStatusOf(status: OrderStatus, total: number, paid: number): PaymentStatus | null {
  if (status === 'HUY') return null
  if (paid >= total && paid > 0) return 'DA_THANH_TOAN'
  if (paid > 0) return 'TRA_MOT_PHAN'
  return total === 0 ? 'DA_THANH_TOAN' : 'CHUA_THANH_TOAN'
}

export function debtOf(status: OrderStatus, total: number, paid: number, paymentConfirmedAt: string | null): number {
  if (status === 'HUY' || !paymentConfirmedAt) return 0
  return Math.max(0, total - paid)
}

const DAY_MS = 24 * 60 * 60 * 1000

interface DebtTerms {
  group: 'LE' | 'QUAN' | 'VANG_LAI'
  paymentTermDays?: number
  debtPeriodDays?: number
}

export function refreshOrderAmounts<T extends OrderAmountsInput>(order: T, terms: DebtTerms): T {
  const totalAmount = orderTotalOf(order)
  const paidAmount = order.payments.reduce((sum, payment) => sum + payment.amount, 0)
  const debtAmount = debtOf(order.status, totalAmount, paidAmount, order.paymentConfirmedAt)
  const storePayoutAmount = order.status === 'HUY' ? 0 : storePayoutOf(order, paidAmount)
  const payoutStillValid = order.storePayout !== null && order.storePayout.confirmedAmount === storePayoutAmount && storePayoutAmount > 0
  const dueFromConfirm = order.paymentConfirmedAt ? Date.parse(order.paymentConfirmedAt) : Number.NaN
  return {
    ...order,
    totalAmount,
    paidAmount,
    debtAmount,
    storePayoutAmount,
    storePayout: payoutStillValid ? order.storePayout : null,
    storePayoutConfirmedAt: payoutStillValid ? order.storePayout!.confirmedAt : null,
    paymentStatus: paymentStatusOf(order.status, totalAmount, paidAmount),
    debtDueDate: order.debtDueDateChosen ? order.debtDueDate :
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
  storePayoutAmount: number
  storePayout: OrderDetail['storePayout']
  storePayoutConfirmedAt: string | null
  paymentStatus: PaymentStatus | null
  debtDueDate: string | null
  debtDueDateChosen?: boolean
  debtPeriodDays: number | null
}
