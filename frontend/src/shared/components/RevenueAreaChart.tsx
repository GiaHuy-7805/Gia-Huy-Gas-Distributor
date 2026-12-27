import { useId } from 'react'
import { Area, AreaChart, CartesianGrid, ReferenceDot, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { cn } from '../ui'
import { formatVnd } from '../utils/format'

export interface RevenueAreaPoint {
  label: string
  current: number
  previous: number
}

interface RevenueAreaChartProps {
  data: readonly RevenueAreaPoint[]
  /** Nhãn chú giải kỳ trước (vd: `Kỳ trước` hoặc `cùng thứ tuần trước`). */
  previousLabel?: string
  /** Mô tả cho trình đọc màn hình. */
  ariaLabel?: string
  /** Lớp chiều cao của khung biểu đồ, mặc định `h-64`. */
  heightClass?: string
}

function compactVndAxis(value: number): string {
  if (Math.abs(value) >= 1_000_000_000) return `${(value / 1_000_000_000).toLocaleString('vi-VN', { maximumFractionDigits: 1 })}tỷ`
  if (Math.abs(value) >= 1_000_000) return `${(value / 1_000_000).toLocaleString('vi-VN', { maximumFractionDigits: 1 })}tr`
  if (Math.abs(value) >= 1_000) return `${Math.round(value / 1_000)}k`
  return String(value)
}

function compactPeakLabel(value: number): string {
  if (Math.abs(value) >= 1_000_000_000) return `${(value / 1_000_000_000).toLocaleString('vi-VN', { maximumFractionDigits: 1 })} tỷ`
  if (Math.abs(value) >= 1_000_000) return `${(value / 1_000_000).toLocaleString('vi-VN', { maximumFractionDigits: 1 })} triệu`
  if (Math.abs(value) >= 1_000) return `${Math.round(value / 1_000)}k`
  return formatVnd(value)
}

interface UnifiedTooltipProps {
  active?: boolean
  label?: string | number
  payload?: readonly { dataKey?: string | number; value?: number }[]
  previousLabel: string
}

function RevenueAreaTooltip({ active, label, payload, previousLabel }: UnifiedTooltipProps) {
  if (!active || !payload || payload.length === 0) return null
  const current = Number(payload.find((p) => p.dataKey === 'current')?.value ?? 0)
  const previous = Number(payload.find((p) => p.dataKey === 'previous')?.value ?? 0)
  const diffPct = previous > 0 ? Math.round(((current - previous) / previous) * 1000) / 10 : null

  return (
    <div className="min-w-[12.5rem] rounded-xl border border-border/80 bg-popover/95 px-3.5 py-2.5 text-sm shadow-lg backdrop-blur-md">
      <div className="mb-2 flex items-center justify-between gap-3 border-b border-border/60 pb-1.5">
        <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{label}</span>
        {diffPct !== null ? (
          <span
            className={cn(
              'rounded-full px-1.5 py-0.5 text-[11px] font-bold tabular-nums',
              diffPct >= 0 ? 'bg-success/15 text-success' : 'bg-destructive/15 text-destructive',
            )}
          >
            {diffPct >= 0 ? '+' : ''}
            {diffPct}%
          </span>
        ) : null}
      </div>
      <div className="space-y-1.5 text-xs">
        <div className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-2 text-muted-foreground">
            <span className="h-2.5 w-2.5 rounded-full bg-accent" aria-hidden="true" />
            Kỳ này
          </span>
          <span className="font-bold tabular-nums text-foreground">{formatVnd(current)}</span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-2 text-muted-foreground">
            <span className="inline-block h-0 w-3 border-t-2 border-dashed border-muted-foreground/60" aria-hidden="true" />
            {previousLabel}
          </span>
          <span className="font-semibold tabular-nums text-muted-foreground">{formatVnd(previous)}</span>
        </div>
      </div>
    </div>
  )
}

/**
 * Biểu đồ miền doanh thu dùng chung cho cả Trang chủ (Dashboard) và Báo cáo doanh thu (Reports),
 * đồng bộ 100%: đường + miền gradient Orange thương hiệu Gia Huy Gas, mốc đỉnh nổi bật,
 * đường nét đứt so sánh kỳ trước và tooltip kính mờ tự tính % tăng/giảm.
 */
export function RevenueAreaChart({
  data,
  previousLabel = 'Kỳ trước',
  ariaLabel = 'Biểu đồ doanh thu theo thời gian',
  heightClass = 'h-64',
}: RevenueAreaChartProps) {
  const gradId = useId().replace(/:/g, '')
  const showDots = data.length <= 16

  // Tìm điểm đỉnh doanh thu để đánh dấu giống mẫu thiết kế Light/Dark Blue
  const peak = data.reduce<RevenueAreaPoint | null>(
    (best, point) => (point.current > 0 && (!best || point.current > best.current) ? point : best),
    null,
  )

  return (
    <div className="flex w-full flex-col space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        {peak ? (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-accent/25 bg-accent/10 px-2.5 py-0.5 font-semibold text-accent">
            Đỉnh kỳ: <strong className="tabular-nums">{compactPeakLabel(peak.current)}</strong> ({peak.label})
          </span>
        ) : (
          <span />
        )}
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
          <span className="inline-flex items-center gap-2 font-medium text-foreground">
            <span className="h-2.5 w-2.5 rounded-full bg-accent" aria-hidden="true" />
            Doanh thu kỳ này
          </span>
          <span className="inline-flex items-center gap-2 font-medium">
            <span className="inline-block h-0 w-4 border-t-2 border-dashed border-muted-foreground/60" aria-hidden="true" />
            {previousLabel}
          </span>
        </div>
      </div>

      <div role="group" aria-label={ariaLabel} className={cn(heightClass, 'w-full min-w-0 shrink-0')}>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={[...data]} margin={{ top: 14, right: 10, left: -4, bottom: 0 }}>
            <defs>
              <linearGradient id={`revArea-${gradId}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="hsl(var(--accent))" stopOpacity={0.36} />
                <stop offset="70%" stopColor="hsl(var(--accent))" stopOpacity={0.1} />
                <stop offset="100%" stopColor="hsl(var(--accent))" stopOpacity={0.01} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke="hsl(var(--border))" strokeDasharray="4 4" strokeOpacity={0.55} vertical={false} />
            <XAxis
              dataKey="label"
              axisLine={false}
              tickLine={false}
              interval="preserveStartEnd"
              minTickGap={18}
              tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }}
              dy={6}
            />
            <YAxis
              axisLine={false}
              tickLine={false}
              tickFormatter={compactVndAxis}
              tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }}
              width={46}
            />
            <Tooltip
              content={(props) => (
                <RevenueAreaTooltip
                  active={props.active}
                  label={props.label}
                  payload={props.payload as readonly { dataKey?: string | number; value?: number }[] | undefined}
                  previousLabel={previousLabel}
                />
              )}
              cursor={{ stroke: 'hsl(var(--accent))', strokeWidth: 1, strokeDasharray: '3 3', strokeOpacity: 0.5 }}
            />
            {peak ? (
              <ReferenceLine
                x={peak.label}
                stroke="hsl(var(--accent))"
                strokeDasharray="3 3"
                strokeOpacity={0.35}
              />
            ) : null}
            <Area
              type="monotone"
              dataKey="previous"
              stroke="hsl(var(--muted-foreground))"
              strokeOpacity={0.5}
              strokeWidth={1.75}
              strokeDasharray="5 5"
              fill="transparent"
              dot={false}
              activeDot={{ r: 4, fill: 'hsl(var(--muted-foreground))', strokeWidth: 0 }}
            />
            <Area
              type="monotone"
              dataKey="current"
              stroke="hsl(var(--accent))"
              strokeWidth={2.75}
              fill={`url(#revArea-${gradId})`}
              dot={showDots ? { r: 3.5, fill: 'hsl(var(--card))', stroke: 'hsl(var(--accent))', strokeWidth: 2 } : false}
              activeDot={{ r: 5.5, fill: 'hsl(var(--accent))', stroke: 'hsl(var(--card))', strokeWidth: 2.5 }}
            />
            {peak ? (
              <ReferenceDot
                x={peak.label}
                y={peak.current}
                r={5}
                fill="hsl(var(--accent))"
                stroke="hsl(var(--card))"
                strokeWidth={2.5}
              />
            ) : null}
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}
