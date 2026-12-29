import type { OrderSummary } from '../types'

type OrderFacts = Pick<OrderSummary, 'status' | 'shellStatus' | 'paymentConfirmedAt' | 'shellOutstanding' | 'storePayoutAmount' | 'storePayoutConfirmedAt'>

export interface OrderActions {
  assignShipper: boolean
  confirmShell: boolean
  returnShell: boolean
  confirmPayment: boolean
  confirmPayout: boolean
  complete: boolean
}

export type PendingStep = 'SHELL' | 'PAYMENT' | 'PAYOUT'

const payoutPending = (order: OrderFacts) => order.storePayoutAmount > 0 && order.storePayoutConfirmedAt === null

export function availableOrderActions(order: OrderFacts): OrderActions {
  const draft = order.status === 'NHAP'
  const shellPending = order.shellStatus === 'CHUA_XAC_NHAN'
  const paymentConfirmed = order.paymentConfirmedAt !== null
  return {
    assignShipper: draft,
    confirmShell: draft && order.shellStatus !== null,
    returnShell: order.status !== 'HUY' && order.shellStatus === 'MUON_VO' && (order.shellOutstanding ?? 0) > 0,
    confirmPayment: draft && !paymentConfirmed,
    confirmPayout: draft && payoutPending(order),
    complete: draft && paymentConfirmed && !shellPending && !payoutPending(order),
  }
}

export function pendingStepsOf(order: OrderFacts): PendingStep[] | null {
  if (order.status !== 'NHAP') return null
  const steps: PendingStep[] = []
  if (order.shellStatus === 'CHUA_XAC_NHAN') steps.push('SHELL')
  if (order.paymentConfirmedAt === null) steps.push('PAYMENT')
  if (payoutPending(order)) steps.push('PAYOUT')
  return steps
}

const STEP_LABELS: Record<PendingStep, string> = { SHELL: 'vỏ', PAYMENT: 'tiền', PAYOUT: 'trả khách' }

export function pendingLabelOf(order: OrderFacts): string | null {
  const steps = pendingStepsOf(order)
  if (steps === null) return null
  if (steps.length === 0) return 'Sẵn sàng hoàn thành'
  return `Chờ xác nhận ${steps.map((step) => STEP_LABELS[step]).join(' và ')}`
}
