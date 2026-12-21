import { Banknote, CircleCheck, Container, Truck } from 'lucide-react'
import { Button } from '../../../shared/ui'
import { availableOrderActions } from '../lib/orderActions'
import type { OrderSummary } from '../types'

export type OrderRowAction = 'assign' | 'shell' | 'return' | 'payment' | 'payout' | 'complete'

interface OrderRowActionsProps {
  order: OrderSummary
  onAction: (action: OrderRowAction, order: OrderSummary) => void
}

/** Các việc quản lý làm sau khi giao, trên từng đơn nháp: gán người giao, xác nhận vỏ, xác nhận tiền, hoàn thành. */
export function OrderRowActions({ order, onAction }: OrderRowActionsProps) {
  const actions = availableOrderActions(order)
  if (!Object.values(actions).some(Boolean)) {
    return <span className="text-muted-foreground">—</span>
  }
  const label = (text: string) => `${text} · ${order.code}`
  return (
    <div className="flex flex-wrap gap-1.5">
      {actions.assignShipper ? (
        <Button size="sm" variant="outline" aria-label={label('Gán người giao')} onClick={() => onAction('assign', order)}>
          <Truck className="h-3.5 w-3.5" aria-hidden="true" />Người giao
        </Button>
      ) : null}
      {actions.confirmShell ? (
        <Button size="sm" variant="outline" aria-label={label('Xác nhận vỏ')} onClick={() => onAction('shell', order)}>
          <Container className="h-3.5 w-3.5" aria-hidden="true" />Vỏ
        </Button>
      ) : null}
      {actions.returnShell ? (
        <Button size="sm" variant="outline" aria-label={label('Thu hồi vỏ mượn')} onClick={() => onAction('return', order)}>
          <Container className="h-3.5 w-3.5" aria-hidden="true" />Trả vỏ mượn (còn {order.shellOutstanding})
        </Button>
      ) : null}
      {actions.confirmPayment ? (
        <Button size="sm" variant="outline" aria-label={label('Xác nhận tiền')} onClick={() => onAction('payment', order)}>
          <Banknote className="h-3.5 w-3.5" aria-hidden="true" />Tiền
        </Button>
      ) : null}
      {actions.confirmPayout ? (
        <Button size="sm" variant="outline" aria-label={label('Xác nhận trả tiền cho khách')} onClick={() => onAction('payout', order)}>
          <Banknote className="h-3.5 w-3.5" aria-hidden="true" />Trả khách
        </Button>
      ) : null}
      {actions.complete ? (
        <Button size="sm" aria-label={label('Hoàn thành đơn')} onClick={() => onAction('complete', order)}>
          <CircleCheck className="h-3.5 w-3.5" aria-hidden="true" />Hoàn thành
        </Button>
      ) : null}
    </div>
  )
}