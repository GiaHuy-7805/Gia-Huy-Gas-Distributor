import { useId, useState } from 'react'
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Skeleton } from '../../../shared/components/Skeleton'
import { Card, CardContent, CardHeader, CardTitle, cn } from '../../../shared/ui'
import { formatVnd } from '../../../shared/utils/format'
import type { DashboardPeriod, RevenueSeries } from '../types'
import { TrendText } from './TrendText'

const PERIODS: readonly { id: DashboardPeriod; label: string; title: string }[] = [
  { id: 'day', label: 'Ngày', title: 'Doanh thu 7 ngày gần nhất' },
  { id: 'week', label: 'Tuần', title: 'Doanh thu 6 tuần gần nhất' },
  { id: 'month', label: 'Tháng', title: 'Doanh thu 6 tháng gần nhất' },
]

interface RevenueChartProps {
  /** `null`: đang tải. Chỉ các kỳ có trong đối tượng mới chọn được. */
  revenue: Partial<Record<DashboardPeriod, RevenueSeries>> | null
}

function compactAxis(value: number): string {
  if (Math.abs(value) >= 1_000_000) return `${(value / 1_000_000).toLocaleString('vi-VN', { maximumFractionDigits: 1 })}tr`
  if (Math.abs(value) >= 1_000) return `${Math.round(value / 1_000)}k`
  return String(value)
}

interface DashTooltipProps {
  active?: boolean
  label?: string | number
  payload?: readonly { dataKey?: string | number; value?: number }[]
  comparisonLabel: string
}

function DashboardRevenueTooltip({ active, label, payload, comparisonLabel }: DashTooltipProps) {
  if (!active || !payload || payload.length === 0) return null
  const current = Number(payload.find((p) => p.dataKey === 'amount')?.value ?? 0)
  const previous = Number(payload.find((p) => p.dataKey === 'previousAmount')?.value ?? 0)
  const diffPct = previous > 0 ? Math.round(((current - previous) / previous) * 1000) / 10 : null

  return (
    <div className="min-w-[12.5rem] rounded-xl border border-border/80 bg-card/95 px-3.5 py-2.5 text-sm shadow-lg backdrop-blur-md">
      <div className="mb-2 flex items-center justify-between gap-3 border-b border-border/60 pb-1.5">
        <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{label}</span>
        {diffPct !== null ? (
          <span
            className={cn(
              'rounded-full px-1.5 py-0.5 text-[11px] font-bold tabular-nums',
              diffPct >= 0 ? 'bg-success/15 text-success' : 'bg-destructive/15 text-destructive',
            )}
          >
            {diffPct >= 0 ? '+' : ''}{diffPct}%
          </span>
        ) : null}
      </div>
      <div className="space-y-1.5 text-xs">
        <div className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-2 text-muted-foreground">
            <span className="h-2.5 w-2.5 rounded-full bg-primary" aria-hidden="true" />
            Kỳ này
          </span>
          <span className="font-bold tabular-nums text-foreground">{formatVnd(current)}</span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-2 text-muted-foreground">
            <span className="inline-block h-0 w-3 border-t-2 border-dashed border-slate-400" aria-hidden="true" />
            {comparisonLabel}
          </span>
          <span className="font-semibold tabular-nums text-muted-foreground">{formatVnd(previous)}</span>
        </div>
      </div>
    </div>
  )
}

/**
 * Biểu đồ miền doanh thu theo ngày/tuần/tháng, so sánh trực quan với kỳ trước.
 * Doanh thu là tiền hàng của đơn hoàn thành, không gồm tiền vỏ. Số liệu đầy đủ vẫn có trong bảng ẩn cho trình đọc màn hình.
 */
export function RevenueChart({ revenue }: RevenueChartProps) {
  const gradId = useId().replace(/:/g, '')
  const [selected, setSelected] = useState<DashboardPeriod>('day')
  const available = PERIODS.filter((period) => revenue?.[period.id])
  const activeId = revenue?.[selected] ? selected : available[0]?.id
  const active = PERIODS.find((period) => period.id === activeId)
  const series = activeId ? revenue?.[activeId] : undefined
  const max = series ? Math.max(0, ...series.buckets.flatMap((bucket) => [bucket.amount, bucket.previousAmount])) : 0

  return (
    <Card aria-busy={revenue === null}>
      <CardHeader className="flex-row flex-wrap items-center justify-between gap-3 pb-3">
        <div>
          <CardTitle className="text-base">{active?.title ?? 'Doanh thu'}</CardTitle>
          {series ? (
            <p className="mt-0.5 text-xs text-muted-foreground">
              <TrendText trend={series.latest} against={series.comparisonLabel} showAmount />
            </p>
          ) : null}
        </div>
        <div role="group" aria-label="Kỳ báo cáo" className="inline-flex rounded-lg bg-muted/70 p-1">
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
                  'rounded-md px-3 py-1 text-xs font-semibold transition-all duration-fast',
                  isActive
                    ? 'bg-card text-primary shadow-xs'
                    : 'text-muted-foreground hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40',
                )}
              >
                {period.label}
              </button>
            )
          })}
        </div>
      </CardHeader>
      <CardContent>
        {revenue === null ? (
          <div role="status" className="space-y-3">
            <Skeleton className="h-56 w-full rounded-xl" />
            <Skeleton className="h-3.5 w-64" />
            <span className="sr-only">Đang tải biểu đồ doanh thu</span>
          </div>
        ) : !series || !active ? (
          <p className="rounded-xl bg-muted/50 px-3 py-12 text-center text-sm text-muted-foreground">
            Chưa có số liệu doanh thu để hiển thị.
          </p>
        ) : max === 0 ? (
          <p className="rounded-xl bg-muted/50 px-3 py-12 text-center text-sm text-muted-foreground">
            Chưa có doanh thu trong các kỳ này.
          </p>
        ) : (
          <figure className="space-y-3">
            <div className="flex flex-wrap items-center justify-end gap-x-5 gap-y-1 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-2 font-medium text-foreground">
                <span className="h-2.5 w-2.5 rounded-full bg-primary" aria-hidden="true" />
                Kỳ này
              </span>
              <span className="inline-flex items-center gap-2 font-medium">
                <span className="inline-block h-0 w-4 border-t-2 border-dashed border-slate-400" aria-hidden="true" />
                Kỳ trước ({series.comparisonLabel})
              </span>
            </div>

            <div className="h-60 w-full min-w-0" aria-hidden="true">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={series.buckets} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id={`dashArea-${gradId}`} x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="hsl(var(--primary))" stopOpacity={0.32} />
                      <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="hsl(var(--border))" strokeDasharray="4 4" strokeOpacity={0.55} vertical={false} />
                  <XAxis
                    dataKey="label"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 12, fill: 'hsl(var(--muted-foreground))' }}
                    dy={6}
                  />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={compactAxis}
                    tick={{ fontSize: 12, fill: 'hsl(var(--muted-foreground))' }}
                    width={52}
                  />
                  <Tooltip
                    content={(props) => (
                      <DashboardRevenueTooltip
                        active={props.active}
                        label={props.label}
                        payload={props.payload as readonly { dataKey?: string | number; value?: number }[] | undefined}
                        comparisonLabel={series.comparisonLabel}
                      />
                    )}
                    cursor={{ stroke: 'hsl(var(--primary))', strokeWidth: 1, strokeDasharray: '3 3', strokeOpacity: 0.45 }}
                  />
                  <Area
                    type="monotone"
                    dataKey="previousAmount"
                    stroke="#94a3b8"
                    strokeWidth={2}
                    strokeDasharray="5 5"
                    fill="transparent"
                    dot={false}
                    activeDot={{ r: 4, fill: '#94a3b8', strokeWidth: 0 }}
                  />
                  <Area
                    type="monotone"
                    dataKey="amount"
                    stroke="hsl(var(--primary))"
                    strokeWidth={2.75}
                    fill={`url(#dashArea-${gradId})`}
                    dot={{ r: 3.5, fill: 'hsl(var(--card))', stroke: 'hsl(var(--primary))', strokeWidth: 2 }}
                    activeDot={{ r: 5.5, fill: 'hsl(var(--primary))', stroke: 'hsl(var(--card))', strokeWidth: 2.5 }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>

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
