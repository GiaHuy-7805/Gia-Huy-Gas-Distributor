import type { OrderSummary } from '../types'

type OrderFacts = Pick<OrderSummary, 'status' | 'shellStatus' | 'paymentConfirmedAt' | 'shellOutstanding' | 'storePayoutAmount' | 'storePayoutConfirmedAt'>

export interface OrderActions {
  assignShipper: boolean
  /** Nút "Vỏ": đơn nháp có hàng kèm vỏ. Độc lập với việc đã xác nhận tiền hay chưa. */
  confirmShell: boolean
  /** Thu lại vỏ khách đang mượn (từng phần), làm được kể cả sau khi đơn hoàn thành. */
  returnShell: boolean
  /** Nút "Tiền": đơn nháp chưa xác nhận tiền. Độc lập với việc đã xác nhận vỏ hay chưa. */
  confirmPayment: boolean
  /** Nút "Trả khách": xác nhận cửa hàng đã trả lại tiền chênh khi tiền thu mua vỏ lớn hơn số khách phải trả. */
  confirmPayout: boolean
  /** Hoàn thành khi mọi xác nhận bắt buộc đã đủ: tiền, vỏ (nếu đơn có hàng kèm vỏ) và tiền trả khách (nếu có). */
  complete: boolean
}

/** Việc còn chờ trên một đơn nháp. Vỏ, tiền, trả khách là các việc riêng, không bắt buộc thứ tự. */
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

/** Các việc còn thiếu; rỗng nghĩa là sẵn sàng hoàn thành. `null` khi đơn đã hoàn thành hoặc đã hủy. */
export function pendingStepsOf(order: OrderFacts): PendingStep[] | null {
  if (order.status !== 'NHAP') return null
  const steps: PendingStep[] = []
  if (order.shellStatus === 'CHUA_XAC_NHAN') steps.push('SHELL')
  if (order.paymentConfirmedAt === null) steps.push('PAYMENT')
  if (payoutPending(order)) steps.push('PAYOUT')
  return steps
}

const STEP_LABELS: Record<PendingStep, string> = { SHELL: 'vỏ', PAYMENT: 'tiền', PAYOUT: 'trả khách' }

/** Nhãn ngắn cho cột "Đơn": "Chờ xác nhận vỏ và tiền", "Sẵn sàng hoàn thành"... */
export function pendingLabelOf(order: OrderFacts): string | null {
  const steps = pendingStepsOf(order)
  if (steps === null) return null
  if (steps.length === 0) return 'Sẵn sàng hoàn thành'
  return `Chờ xác nhận ${steps.map((step) => STEP_LABELS[step]).join(' và ')}`
}
