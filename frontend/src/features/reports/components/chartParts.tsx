import type { ReactNode } from 'react'
import { formatQuantity, formatVnd } from '../../../shared/utils/format'

export const CHART_COLORS = {
  primary: 'hsl(var(--primary))',
  accent: 'hsl(var(--accent))',
  destructive: 'hsl(var(--destructive))',
  muted: 'hsl(var(--muted-foreground))',
  grid: 'hsl(var(--border))',
} as const

/** `1.250.000` → `1,3tr`; `450.000` → `450k`. Chỉ dùng cho nhãn trục, số chính xác ở tooltip và bảng. */
export function compactVnd(value: number): string {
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
  kind: 'vnd' | 'quantity'
}

/** Tooltip dùng chung: nhãn + từng chuỗi số liệu, định dạng Việt Nam. */
export function ChartTooltip({ active, label, payload, kind }: ChartTooltipProps) {
  if (!active || !payload || payload.length === 0) return null
  const format = kind === 'vnd' ? formatVnd : formatQuantity
  return (
    <div className="rounded-md border bg-card px-3 py-2 text-sm shadow-md">
      <p className="mb-1 font-semibold">{label}</p>
      <ul className="space-y-0.5">
        {payload.map((item) => (
          <li key={String(item.name)} className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ backgroundColor: item.color }} aria-hidden="true" />
            <span className="text-muted-foreground">{item.name}:</span>
            <span className="font-semibold tabular-nums">{typeof item.value === 'number' ? format(item.value) : '—'}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

/** Khung biểu đồ: có mô tả cho trình đọc màn hình; bảng số liệu tương đương luôn có bên dưới. */
export function ChartFrame({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div role="group" aria-label={label} className="h-80 w-full min-w-0">
      {children}
    </div>
  )
}
