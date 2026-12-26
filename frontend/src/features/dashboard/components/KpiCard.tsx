import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { Skeleton } from '../../../shared/components/Skeleton'
import { Card, CardContent, cn } from '../../../shared/ui'

interface KpiCardProps {
  title: string
  icon: LucideIcon
  /** `null`: đang tải (hiện skeleton). */
  value: string | null
  caption?: ReactNode
  tone?: 'default' | 'warning' | 'danger'
}

const TONE_ICON: Record<NonNullable<KpiCardProps['tone']>, string> = {
  default: 'bg-primary/10 text-primary',
  warning: 'bg-warning-soft text-warning',
  danger: 'bg-destructive/10 text-destructive',
}

/** Thẻ chỉ số: tiêu đề, giá trị lớn và chú thích. Tiền/số luôn do nơi gọi định dạng (VND `1.234.000đ`). */
export function KpiCard({ title, icon: Icon, value, caption, tone = 'default' }: KpiCardProps) {
  const loading = value === null
  return (
    <Card aria-busy={loading} className="transition-shadow duration-fast hover:shadow-sm">
      <CardContent className="space-y-2.5 p-5">
        <div className="flex items-center justify-between gap-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{title}</p>
          <span className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ring-1 ring-inset ring-black/5', TONE_ICON[tone])}>
            <Icon className="h-4 w-4" aria-hidden="true" />
          </span>
        </div>
        {loading ? (
          <>
            <Skeleton className="h-8 w-32" />
            <Skeleton className="h-3.5 w-40" />
            <span className="sr-only">Đang tải</span>
          </>
        ) : (
          <>
            <p className="text-2xl font-extrabold tabular-nums tracking-tight">{value}</p>
            {caption ? <div className="text-xs text-muted-foreground">{caption}</div> : null}
          </>
        )}
      </CardContent>
    </Card>
  )
}
