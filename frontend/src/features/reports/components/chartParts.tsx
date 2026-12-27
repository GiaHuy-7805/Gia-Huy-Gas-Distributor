import type { ReactNode } from 'react'
import { formatQuantity, formatVnd } from '../../../shared/utils/format'

/** Bảng màu biểu đồ đồng bộ chủ đề Light Blue / Dark Blue + Orange thương hiệu Gia Huy Gas. */
export const CHART_COLORS = {
  primary: 'hsl(var(--primary))',
  revenue: 'hsl(var(--accent))',
  primaryLight: '#38bdf8',
  primaryDeep: '#1764be',
  teal: '#0d9488',
  amber: '#f59e0b',
  destructive: '#e11d48',
  slate: '#94a3b8',
  accent: 'hsl(var(--accent))',
  muted: 'hsl(var(--muted-foreground))',
  grid: 'hsl(var(--border))',
} as const

export const CHART_AXIS_TICK = {
  fontSize: 12,
  fill: 'hsl(var(--muted-foreground))',
} as const

/** `1.250.000` → `1,3tr`; `450.000` → `450k`. Chỉ dùng cho nhãn trục, số chính xác ở tooltip và bảng. */
export function compactVnd(value: number): string {
  if (Math.abs(value) >= 1_000_000_000) return `${(value / 1_000_000_000).toLocaleString('vi-VN', { maximumFractionDigits: 1 })}tỷ`
  if (Math.abs(value) >= 1_000_000) return `${(value / 1_000_000).toLocaleString('vi-VN', { maximumFractionDigits: 1 })}tr`
  if (Math.abs(value) >= 1_000) return `${Math.round(value / 1_000)}k`
  return String(value)
}

interface TooltipItem {
  name?: string | number
  value?: string | number | readonly (string | number)[]
  color?: string
}

interface ChartTooltipProps {
  active?: boolean
  label?: string | number
  payload?: readonly TooltipItem[]
  kind: 'vnd' | 'quantity' | 'orders' | 'cylinders'
}

/** Tooltip hiện đại dạng kính mờ: nhãn đậm, chấm màu tròn, số thẳng hàng tabular-nums. */
export function ChartTooltip({ active, label, payload, kind }: ChartTooltipProps) {
  if (!active || !payload || payload.length === 0) return null
  const format = (val: number) => {
    if (kind === 'vnd') return formatVnd(val)
    if (kind === 'orders') return `${formatQuantity(val)} đơn`
    if (kind === 'cylinders') return `${formatQuantity(val)} bình`
    return formatQuantity(val)
  }
  return (
    <div className="min-w-[11rem] rounded-xl border border-border/80 bg-card/95 px-3.5 py-2.5 text-sm shadow-lg backdrop-blur-md">
      {label !== undefined && label !== '' ? (
        <p className="mb-2 border-b border-border/60 pb-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          {label}
        </p>
      ) : null}
      <ul className="space-y-1.5">
        {payload.map((item) => (
          <li key={String(item.name)} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-2 text-xs text-muted-foreground">
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-full ring-2 ring-background"
                style={{ backgroundColor: item.color ?? CHART_COLORS.primary }}
                aria-hidden="true"
              />
              {item.name}
            </span>
            <span className="font-bold tabular-nums text-foreground">
              {typeof item.value === 'number' ? format(item.value) : '—'}
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}

/** Thanh chú giải tối giản thay cho Legend mặc định của Recharts. */
export function ChartLegendBar({
  items,
}: {
  items: readonly { label: string; color: string; dashed?: boolean }[]
}) {
  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-muted-foreground">
      {items.map((item) => (
        <span key={item.label} className="inline-flex items-center gap-2 font-medium">
          {item.dashed ? (
            <span
              className="inline-block h-0 w-4 border-t-2 border-dashed"
              style={{ borderColor: item.color }}
              aria-hidden="true"
            />
          ) : (
            <span
              className="h-2.5 w-2.5 rounded-full shadow-xs"
              style={{ backgroundColor: item.color }}
              aria-hidden="true"
            />
          )}
          {item.label}
        </span>
      ))}
    </div>
  )
}

/** Khung biểu đồ: có mô tả cho trình đọc màn hình; bảng số liệu tương đương luôn có bên dưới. */
export function ChartFrame({
  label,
  heightClass = 'h-80',
  children,
}: {
  label: string
  heightClass?: string
  children: ReactNode
}) {
  return (
    <div role="group" aria-label={label} className={`${heightClass} w-full min-w-0`}>
      {children}
    </div>
  )
}
