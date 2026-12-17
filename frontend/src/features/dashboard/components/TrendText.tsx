import { ArrowDownRight, ArrowUpRight } from 'lucide-react'
import { formatPercent, formatVnd } from '../../../shared/utils/format'
import { cn } from '../../../shared/ui'
import type { TrendValue } from '../types'

/**
 * Chênh lệch so với kỳ trước: mũi tên + dấu + chữ (không chỉ dựa vào màu). Kỳ trước bằng 0 thì không tính
 * phần trăm và nói rõ thay vì hiện số vô nghĩa.
 */
export function TrendText({ trend, against, showAmount = false }: { trend: TrendValue; against: string; showAmount?: boolean }) {
  if (trend.changePercent === null) {
    return <span className="text-muted-foreground">Chưa có số liệu {against} để so sánh</span>
  }
  const delta = trend.amount - trend.previousAmount
  const direction = trend.changePercent > 0 ? 'up' : trend.changePercent < 0 ? 'down' : 'flat'
  const Icon = direction === 'down' ? ArrowDownRight : ArrowUpRight
  return (
    <span
      className={cn(
        'inline-flex flex-wrap items-center gap-x-1',
        direction === 'up' && 'text-success',
        direction === 'down' && 'text-destructive',
        direction === 'flat' && 'text-muted-foreground',
      )}
    >
      {direction === 'flat' ? null : <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
      <span className="font-semibold">
        <span className="sr-only">{direction === 'up' ? 'Tăng ' : direction === 'down' ? 'Giảm ' : 'Không đổi '}</span>
        {direction === 'up' ? '+' : direction === 'down' ? '−' : ''}
        {formatPercent(trend.changePercent)}
      </span>
      {showAmount && direction !== 'flat' ? <span>({delta > 0 ? '+' : '−'}{formatVnd(Math.abs(delta))})</span> : null}
      <span className="text-muted-foreground">so với {against}</span>
    </span>
  )
}
