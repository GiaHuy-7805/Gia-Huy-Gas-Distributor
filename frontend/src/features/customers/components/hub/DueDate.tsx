import { Badge } from '../../../../shared/ui'
import { todayIsoDate } from '../../../../shared/utils/date'
import { formatDate } from '../../../../shared/utils/format'
import { isOverdue } from '../../rules'

export function DueDate({ value }: { value: string }) {
  const today = todayIsoDate()
  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap tabular-nums">
      {formatDate(value)}
      {isOverdue(value, today) ? <Badge variant="destructive">Quá hạn</Badge> : value === today ? <Badge variant="warning">Hôm nay</Badge> : null}
    </span>
  )
}
