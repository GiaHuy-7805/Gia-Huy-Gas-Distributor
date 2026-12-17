import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { Card, CardContent } from '../ui'

interface KpiCardProps {
  icon: LucideIcon
  label: string
  value: ReactNode
  children?: ReactNode
  tone?: 'danger' | 'warning'
}

/** Thẻ chỉ số dùng chung (Báo cáo, Công nợ...). `tone` chỉ nhấn mạnh; ý nghĩa luôn có chữ đi kèm. */
export function KpiCard({ icon: Icon, label, value, children, tone }: KpiCardProps) {
  const toneClass = tone === 'danger' ? 'bg-destructive/10 text-destructive' : tone === 'warning' ? 'bg-warning-soft text-warning' : 'bg-primary/10 text-primary'
  return (
    <Card>
      <CardContent className="flex items-start gap-3 p-4">
        <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${toneClass}`}>
          <Icon className="h-5 w-5" aria-hidden="true" />
        </span>
        <div className="min-w-0 space-y-0.5">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{label}</p>
          <p className="text-xl font-bold tabular-nums">{value}</p>
          {children ? <div className="text-xs text-muted-foreground">{children}</div> : null}
        </div>
      </CardContent>
    </Card>
  )
}
