import { BellRing } from 'lucide-react'
import { ErrorState } from '../../../shared/components/StateBlocks'
import type { AsyncResource } from '../../../shared/hooks/useAsyncResource'
import { Button, Card, StatusBadge } from '../../../shared/ui'
import { formatDate, formatVnd } from '../../../shared/utils/format'
import type { DebtReminders, ReceivableSummary } from '../types'

interface ReminderPanelProps {
  resource: AsyncResource<DebtReminders>
  onOpen: (receivable: ReceivableSummary) => void
  onShowAll: () => void
}

const PREVIEW_COUNT = 4

/** UC-18 · BR-14: nhắc nợ đến hạn/quá hạn ngay trong ứng dụng cho ADMIN, MANAGER, STAFF. Không gửi email/SMS. */
export function ReminderPanel({ resource, onOpen, onShowAll }: ReminderPanelProps) {
  const data = resource.data
  if (!data) {
    return resource.status === 'error' ? <Card><ErrorState error={resource.error} onRetry={resource.reload} /></Card> : null
  }

  const items = [...data.overdue, ...data.dueToday]
  const total = data.overdueTotal.count + data.dueTodayTotal.count
  if (total === 0) {
    return (
      <div role="status" className="flex items-center gap-3 rounded-lg border bg-success-soft p-3 text-sm text-success">
        <BellRing className="h-4 w-4 shrink-0" aria-hidden="true" />
        Không có khoản nợ nào đến hạn hoặc quá hạn hôm nay.
      </div>
    )
  }

  return (
    <section aria-labelledby="reminder-heading" className="rounded-lg border border-warning/40 bg-warning-soft p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <BellRing className="mt-0.5 h-5 w-5 shrink-0 text-warning" aria-hidden="true" />
          <div>
            <h2 id="reminder-heading" className="font-semibold text-warning">Nhắc nợ hôm nay</h2>
            <p className="text-sm text-foreground">
              {data.overdueTotal.count} khoản quá hạn ({formatVnd(data.overdueTotal.amount)}) và {data.dueTodayTotal.count} khoản đến hạn hôm nay ({formatVnd(data.dueTodayTotal.amount)}).
            </p>
          </div>
        </div>
        <Button variant="outline" size="sm" onClick={onShowAll}>Lọc các khoản cần thu</Button>
      </div>
      <ul className="mt-3 divide-y rounded-md border bg-card">
        {items.slice(0, PREVIEW_COUNT).map((item) => (
          <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm">
            <div className="min-w-0">
              <button type="button" onClick={() => onOpen(item)} className="font-semibold text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                {item.customerName}
              </button>
              <span className="text-muted-foreground"> · {item.label} · hạn {formatDate(item.dueDate)}</span>
            </div>
            <div className="flex items-center gap-2">
              <StatusBadge status={item.status} />
              <span className="font-semibold tabular-nums">{formatVnd(item.remaining)}</span>
            </div>
          </li>
        ))}
      </ul>
      {total > PREVIEW_COUNT ? <p className="mt-2 text-xs text-muted-foreground">Còn {total - PREVIEW_COUNT} khoản khác.</p> : null}
      <p className="mt-2 text-xs text-muted-foreground">Nhắc trong ứng dụng, tạo mỗi ngày cho ADMIN, MANAGER, STAFF (BR-14). Chưa gửi email hoặc SMS.</p>
    </section>
  )
}
