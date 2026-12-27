import { TrendingUp } from 'lucide-react'
import { useState } from 'react'
import { RevenueAreaChart } from '../../../shared/components/RevenueAreaChart'
import { Skeleton } from '../../../shared/components/Skeleton'
import { Card, CardContent, CardHeader, CardTitle, cn } from '../../../shared/ui'
import { formatVnd } from '../../../shared/utils/format'
import type { DashboardPeriod, RevenueSeries } from '../types'
import { TrendText } from './TrendText'

const PERIODS: readonly { id: DashboardPeriod; label: string; title: string }[] = [
  { id: 'day', label: '7 ngày', title: 'Doanh thu theo thời gian' },
  { id: 'week', label: '6 tuần', title: 'Doanh thu theo thời gian' },
  { id: 'month', label: '6 tháng', title: 'Doanh thu theo thời gian' },
]

interface RevenueChartProps {
  /** `null`: đang tải. Chỉ các kỳ có trong đối tượng mới chọn được. */
  revenue: Partial<Record<DashboardPeriod, RevenueSeries>> | null
  className?: string
}

/**
 * Biểu đồ miền doanh thu trên Trang chủ — dùng chung `RevenueAreaChart` với trang Báo cáo doanh thu.
 * Doanh thu là tiền hàng của đơn hoàn thành, không gồm tiền vỏ. Số liệu đầy đủ vẫn có trong bảng ẩn cho trình đọc màn hình.
 */
export function RevenueChart({ revenue, className }: RevenueChartProps) {
  const [selected, setSelected] = useState<DashboardPeriod>('day')
  const available = PERIODS.filter((period) => revenue?.[period.id])
  const activeId = revenue?.[selected] ? selected : available[0]?.id
  const active = PERIODS.find((period) => period.id === activeId)
  const series = activeId ? revenue?.[activeId] : undefined
  const max = series ? Math.max(0, ...series.buckets.flatMap((bucket) => [bucket.amount, bucket.previousAmount])) : 0

  return (
    <Card aria-busy={revenue === null} className={cn('flex flex-col', className)}>
      <CardHeader className="flex-row flex-wrap items-center justify-between gap-3 pb-3">
        <div>
          <CardTitle className="flex items-center gap-2 text-base">
            <TrendingUp className="h-4 w-4 text-primary" aria-hidden="true" />
            {active?.title ?? 'Doanh thu theo thời gian'}
          </CardTitle>
          {series ? (
            <p className="mt-0.5 text-xs text-muted-foreground">
              <TrendText trend={series.latest} against={series.comparisonLabel} showAmount />
            </p>
          ) : null}
        </div>
        <div role="group" aria-label="Kỳ báo cáo" className="inline-flex rounded-full bg-muted/80 p-1">
          {PERIODS.map((period) => {
            const enabled = !!revenue?.[period.id]
            const isActive = period.id === activeId
            return (
              <button
                key={period.id}
                type="button"
                aria-pressed={isActive}
                disabled={!enabled}
                title={enabled ? undefined : 'Chưa có số liệu cho kỳ này'}
                onClick={() => setSelected(period.id)}
                className={cn(
                  'rounded-full px-3.5 py-1 text-xs font-semibold transition-all duration-fast',
                  isActive
                    ? 'bg-gradient-to-b from-primary to-primary-hover text-primary-foreground shadow-[0_2px_8px_-2px_hsl(var(--primary)/0.45)]'
                    : 'text-muted-foreground hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40',
                )}
              >
                {period.label}
              </button>
            )
          })}
        </div>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col justify-between">
        {revenue === null ? (
          <div role="status" className="space-y-3">
            <Skeleton className="h-64 w-full rounded-xl" />
            <Skeleton className="h-3.5 w-64" />
            <span className="sr-only">Đang tải biểu đồ doanh thu</span>
          </div>
        ) : !series || !active ? (
          <p className="rounded-xl bg-muted/50 px-3 py-14 text-center text-sm text-muted-foreground">
            Chưa có số liệu doanh thu để hiển thị.
          </p>
        ) : max === 0 ? (
          <p className="rounded-xl bg-muted/50 px-3 py-14 text-center text-sm text-muted-foreground">
            Chưa có doanh thu trong các kỳ này.
          </p>
        ) : (
          <figure className="flex flex-1 flex-col">
            <RevenueAreaChart
              data={series.buckets.map((bucket) => ({
                label: bucket.label,
                current: bucket.amount,
                previous: bucket.previousAmount,
              }))}
              previousLabel={`Kỳ trước (${series.comparisonLabel})`}
              ariaLabel={active.title}
              heightClass="h-52 sm:h-64"
            />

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
