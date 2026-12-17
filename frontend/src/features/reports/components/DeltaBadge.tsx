import { Minus, TrendingDown, TrendingUp } from 'lucide-react'
import { cn } from '../../../shared/ui'
import { formatVnd } from '../../../shared/utils/format'
import type { Delta } from '../types'

/** Chênh lệch so với kỳ trước (BR-23): số tiền và phần trăm, kèm mũi tên và dấu (không chỉ dựa vào màu). */
export function DeltaBadge({ delta, money = true }: { delta: Delta; money?: boolean }) {
  const direction = delta.amount > 0 ? 'up' : delta.amount < 0 ? 'down' : 'flat'
  const Icon = direction === 'up' ? TrendingUp : direction === 'down' ? TrendingDown : Minus
  const sign = direction === 'up' ? '+' : direction === 'down' ? '−' : ''
  const absolute = Math.abs(delta.amount)
  const amountText = money ? formatVnd(absolute) : String(absolute)
  const percentText = delta.percent === null ? 'kỳ trước = 0' : `${sign}${Math.abs(delta.percent).toLocaleString('vi-VN', { maximumFractionDigits: 1 })}%`
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 text-xs font-semibold',
        direction === 'up' ? 'text-success' : direction === 'down' ? 'text-destructive' : 'text-muted-foreground',
      )}
    >
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      {sign}{amountText} ({percentText}) so với kỳ trước
    </span>
  )
}
