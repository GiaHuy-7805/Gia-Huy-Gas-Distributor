import { PackageCheck } from 'lucide-react'
import { EmptyState } from '../../../../shared/components/StateBlocks'
import { Button } from '../../../../shared/ui'
import { formatDate, formatQuantity } from '../../../../shared/utils/format'
import type { CustomerDetail, ShellDebtItem } from '../../types'

export interface ReturnTarget {
  orderId: string
  debt: ShellDebtItem
}

interface ShellPanelProps {
  customer: CustomerDetail
  canReturn: boolean
  onReturn: (target: ReturnTarget) => void
}

export function ShellPanel({ customer, canReturn, onReturn }: ShellPanelProps) {
  const open = customer.shellDebts.filter((debt) => debt.outstandingQuantity > 0)
  const orderIdByCode = new Map(customer.orders.map((order) => [order.code, order.id]))

  if (open.length === 0) {
    return (
      <EmptyState
        icon={PackageCheck}
        title="Không có vỏ đang mượn"
        description={customer.group === 'QUAN' ? 'Khách đã trả đủ vỏ.' : 'Chỉ khách quán (QUAN) được mượn vỏ.'}
      />
    )
  }

  return (
    <ul aria-label="Vỏ đang mượn" className="divide-y rounded-lg border">
      {open.map((debt) => {
        const orderId = orderIdByCode.get(debt.orderCode)
        return (
          <li key={debt.id} className="flex flex-wrap items-center justify-between gap-3 p-3 text-sm">
            <div className="min-w-0 space-y-1">
              <p className="font-mono text-xs font-semibold">{debt.orderCode}</p>
              <p>{debt.productName}</p>
              <p className="text-muted-foreground">
                Còn nợ <strong className="text-foreground">{formatQuantity(debt.outstandingQuantity)}</strong>/{formatQuantity(debt.borrowedQuantity)} vỏ, mượn từ {formatDate(debt.since)}
              </p>
            </div>
            {canReturn && orderId ? (
              <Button size="sm" onClick={() => onReturn({ orderId, debt })} aria-label={`Thu hồi vỏ đơn ${debt.orderCode}`}>
                Thu hồi vỏ
              </Button>
            ) : null}
          </li>
        )
      })}
    </ul>
  )
}
