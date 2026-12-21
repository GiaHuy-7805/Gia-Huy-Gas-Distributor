import { useState } from 'react'
import { Skeleton } from '../../../shared/components/Skeleton'
import { Button, Card, CardContent, CardHeader, CardTitle, cn } from '../../../shared/ui'
import { formatVnd } from '../../../shared/utils/format'
import type { DashboardPeriod, RevenueSeries } from '../types'
import { TrendText } from './TrendText'

const PERIODS: readonly { id: DashboardPeriod; label: string; title: string }[] = [
  { id: 'day', label: 'Ngày', title: 'Doanh thu 7 ngày gần nhất' },
  { id: 'week', label: 'Tuần', title: 'Doanh thu 6 tuần gần nhất' },
  { id: 'month', label: 'Tháng', title: 'Doanh thu 6 tháng gần nhất' },
]

interface RevenueChartProps {
  /** `null`: đang tải. Chỉ các kỳ có trong đối tượng mới chọn được (BR-23). */
  revenue: Partial<Record<DashboardPeriod, RevenueSeries>> | null
}

const barHeight = (value: number, max: number) => (value <= 0 || max <= 0 ? '0%' : `${Math.max(2, Math.round((value / max) * 100))}%`)

/**
 * Biểu đồ cột doanh thu theo ngày/tuần/tháng, mỗi mốc có cột "kỳ trước" để so sánh (BR-23).
 * Doanh thu ở đây là tiền hàng của đơn hoàn thành, không gồm tiền vỏ. Cột chỉ để nhìn; số liệu đầy đủ nằm trong bảng ẩn cho trình đọc màn hình.
 */
export function RevenueChart({ revenue }: RevenueChartProps) {
  const [selected, setSelected] = useState<DashboardPeriod>('day')
  const available = PERIODS.filter((period) => revenue?.[period.id])
  const activeId = revenue?.[selected] ? selected : available[0]?.id
  const active = PERIODS.find((period) => period.id === activeId)
  const series = activeId ? revenue?.[activeId] : undefined
  const max = series ? Math.max(0, ...series.buckets.flatMap((bucket) => [bucket.amount, bucket.previousAmount])) : 0

  return (
    <Card aria-busy={revenue === null}>
      <CardHeader className="flex-row flex-wrap items-center justify-between gap-3 pb-3">
        <CardTitle className="text-base">{active?.title ?? 'Doanh thu'}</CardTitle>
        <div role="group" aria-label="Kỳ báo cáo" className="flex gap-1">
          {PERIODS.map((period) => {
            const enabled = !!revenue?.[period.id]
            return (
              <Button
                key={period.id}
                type="button"
                size="sm"
                variant={period.id === activeId ? 'default' : 'outline'}
                className="h-8 px-3"
                aria-pressed={period.id === activeId}
                disabled={!enabled}
                title={enabled ? undefined : 'Chưa có số liệu cho kỳ này'}
                onClick={() => setSelected(period.id)}
              >
                {period.label}
              </Button>
            )
          })}
        </div>
      </CardHeader>
      <CardContent>
        {revenue === null ? (
          <div role="status" className="space-y-3">
            <Skeleton className="h-48 w-full" />
            <Skeleton className="h-3.5 w-64" />
            <span className="sr-only">Đang tải biểu đồ doanh thu</span>
          </div>
        ) : !series || !active ? (
          <p className="rounded-md bg-muted/60 px-3 py-10 text-center text-sm text-muted-foreground">Chưa có số liệu doanh thu để hiển thị.</p>
        ) : max === 0 ? (
          <p className="rounded-md bg-muted/60 px-3 py-10 text-center text-sm text-muted-foreground">Chưa có doanh thu trong các kỳ này.</p>
        ) : (
          <figure className="space-y-3">
            <div className="flex h-48 items-end gap-2" aria-hidden="true">
              {series.buckets.map((bucket, index) => {
                const latest = index === series.buckets.length - 1
                return (
                  <div
                    key={bucket.label}
                    className="flex h-full min-w-0 flex-1 items-end justify-center gap-0.5"
                    title={`${bucket.label}: ${formatVnd(bucket.amount)} (kỳ trước: ${formatVnd(bucket.previousAmount)})`}
                  >
                    <div className="w-1/2 max-w-5 rounded-t bg-muted-foreground/30" style={{ height: barHeight(bucket.previousAmount, max) }} />
                    <div className={cn('w-1/2 max-w-5 rounded-t', latest ? 'bg-primary' : 'bg-primary/60')} style={{ height: barHeight(bucket.amount, max) }} />
                  </div>
                )
              })}
            </div>
            <div className="flex gap-2 text-[11px] text-muted-foreground" aria-hidden="true">
              {series.buckets.map((bucket) => (
                <span key={bucket.label} className="min-w-0 flex-1 truncate text-center">{bucket.label}</span>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-primary" aria-hidden="true" />Kỳ này</span>
              <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-muted-foreground/30" aria-hidden="true" />Kỳ trước ({series.comparisonLabel})</span>
            </div>
            <figcaption className="space-y-1 text-sm">
              <p><TrendText trend={series.latest} against={series.comparisonLabel} showAmount /></p>
              <p className="text-xs text-muted-foreground">Doanh thu là tiền hàng của đơn hoàn thành, không gồm tiền vỏ và không trừ công nợ.</p>
            </figcaption>
            <table className="sr-only">
              <caption>{active.title}</caption>
              <thead>
                <tr><th>Kỳ</th><th>Kỳ này</th><th>Kỳ trước</th></tr>
              </thead>
              <tbody>
                {series.buckets.map((bucket) => (
                  <tr key={bucket.label}><td>{bucket.label}</td><td>{formatVnd(bucket.amount)}</td><td>{formatVnd(bucket.previousAmount)}</td></tr>
                ))}
              </tbody>
            </table>
          </figure>
        )}
      </CardContent>
    </Card>
  )
}
