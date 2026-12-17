import type { OrderSummary } from '../types'

type OrderFacts = Pick<OrderSummary, 'status' | 'shellStatus' | 'paymentConfirmedAt' | 'shellOutstanding'>

export interface OrderActions {
  assignShipper: boolean
  /** Nút "Vỏ": chỉ với đơn có hàng kèm vỏ và trước khi xác nhận tiền (tiền vỏ làm đổi tổng đơn). */
  confirmShell: boolean
  /** Nút "Vỏ" sau khi đã xác nhận tiền: thu lại vỏ khách đang mượn. */
  returnShell: boolean
  /** Nút xác nhận tiền: sau khi vỏ đã xác nhận (nếu đơn có vỏ). */
  confirmPayment: boolean
  /** Hoàn thành khi cả vỏ và tiền đã xác nhận đủ. */
  complete: boolean
}

/** Việc kế tiếp quản lý cần làm trên một đơn nháp; `null` khi đơn đã hoàn thành hoặc đã hủy. */
export type PendingStep = 'SHELL' | 'PAYMENT' | 'COMPLETE'

export function availableOrderActions(order: OrderFacts): OrderActions {
  const draft = order.status === 'NHAP'
  const shellPending = order.shellStatus === 'CHUA_XAC_NHAN'
  const paymentConfirmed = order.paymentConfirmedAt !== null
  return {
    assignShipper: draft,
    confirmShell: draft && order.shellStatus !== null && !paymentConfirmed,
    returnShell: order.status !== 'HUY' && (paymentConfirmed || !draft) && (order.shellOutstanding ?? 0) > 0,
    confirmPayment: draft && !paymentConfirmed && !shellPending,
    complete: draft && paymentConfirmed && !shellPending,
  }
}

export function pendingStepOf(order: OrderFacts): PendingStep | null {
  if (order.status !== 'NHAP') return null
  if (order.shellStatus === 'CHUA_XAC_NHAN') return 'SHELL'
  return order.paymentConfirmedAt === null ? 'PAYMENT' : 'COMPLETE'
}

export const PENDING_STEP_LABELS: Record<PendingStep, string> = {
  SHELL: 'Chờ xác nhận vỏ',
  PAYMENT: 'Chờ xác nhận tiền',
  COMPLETE: 'Sẵn sàng hoàn thành',
}