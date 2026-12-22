import { Wallet } from 'lucide-react'
import { EmptyState, ErrorState, LoadingBlock } from '../../../../shared/components/StateBlocks'
import type { AsyncResource } from '../../../../shared/hooks/useAsyncResource'
import { Button } from '../../../../shared/ui'
import { formatDateTime, formatVnd } from '../../../../shared/utils/format'
import type { ReceivableSummary } from '../../../debts/types'
import type { CustomerDetail } from '../../types'
import { DueDate } from './DueDate'

interface DebtPanelProps {
  customer: CustomerDetail
  receivables: AsyncResource<readonly ReceivableSummary[]>
  canCollect: boolean
  onCollect: (receivable: ReceivableSummary) => void
}

export function DebtPanel({ customer, receivables, canCollect, onCollect }: DebtPanelProps) {
  // Chỉ nhận dữ liệu của đúng khách đang mở (dữ liệu cũ còn giữ lại khi đổi khách).
  const items = receivables.data?.every((item) => item.customerId === customer.id) ? receivables.data : null

  return (
    <div className="space-y-5">
      <p className="text-sm">
        Nợ hiện tại: <strong className="tabular-nums">{formatVnd(customer.totalDebt)}</strong>
      </p>

      {!items ? (
        receivables.status === 'error' ? <ErrorState error={receivables.error} onRetry={receivables.reload} /> : <LoadingBlock label="Đang tải công nợ…" />
      ) : items.length === 0 ? (
        <EmptyState title="Không có khoản nợ" description="Khách đang không nợ khoản nào." />
      ) : (
        <ul aria-label="Khoản còn nợ" className="divide-y rounded-lg border">
          {items.map((item) => (
            <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 p-3 text-sm">
              <div className="min-w-0 space-y-1">
                <p className="font-semibold">{item.label}</p>
                <p className="text-muted-foreground">Hạn <DueDate value={item.dueDate} /></p>
                <p>
                  Còn nợ <strong className="tabular-nums">{formatVnd(item.remaining)}</strong>
                  {item.paidAmount > 0 ? <span className="text-muted-foreground"> (đã trả {formatVnd(item.paidAmount)})</span> : null}
                </p>
              </div>
              {canCollect ? (
                <Button size="sm" onClick={() => onCollect(item)} aria-label={`Thu nợ ${item.label}`}>
                  <Wallet className="h-4 w-4" aria-hidden="true" /> Thu nợ
                </Button>
              ) : null}
            </li>
          ))}
        </ul>
      )}

      <section aria-label="Lịch sử thanh toán" className="space-y-2">
        <h3 className="text-sm font-semibold">Lịch sử thanh toán</h3>
        {customer.payments.length === 0 ? (
          <p className="text-sm text-muted-foreground">Chưa có thanh toán.</p>
        ) : (
          <ul className="divide-y rounded-lg border">
            {customer.payments.map((payment) => (
              <li key={payment.id} className="flex items-start justify-between gap-3 p-3 text-sm">
                <div>
                  <p>{payment.appliedTo}</p>
                  <p className="text-xs text-muted-foreground">{formatDateTime(payment.paidAt)}, {payment.method}, {payment.receivedBy} thu</p>
                </div>
                <strong className="whitespace-nowrap tabular-nums">{formatVnd(payment.amount)}</strong>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
