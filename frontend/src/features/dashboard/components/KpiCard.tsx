import type { LucideIcon } from 'lucide-react'
import { useId, type ReactNode } from 'react'
import { Skeleton } from '../../../shared/components/Skeleton'
import { Card, CardContent, cn } from '../../../shared/ui'

export type KpiTone = 'teal' | 'accent' | 'indigo' | 'sky' | 'warning' | 'danger'

interface KpiCardProps {
  title: string
  icon: LucideIcon
  /** `null`: đang tải (hiện skeleton). */
  value: string | null
  caption?: ReactNode
  tone?: KpiTone
  /** Đường xu hướng mini có nền chuyển sắc ở góc dưới phải giống mẫu Light/Dark Blue. */
  sparkline?: 'up' | 'steady' | 'down'
}

const TONE_ICON: Record<KpiTone, string> = {
  teal: 'bg-gradient-to-br from-teal-500/25 to-emerald-400/15 text-teal-700 ring-teal-500/25 dark:text-teal-300',
  accent: 'bg-gradient-to-br from-orange-500/25 to-amber-400/15 text-orange-600 ring-orange-500/25 dark:text-orange-300',
  indigo: 'bg-gradient-to-br from-indigo-500/25 to-violet-400/15 text-indigo-600 ring-indigo-500/25 dark:text-indigo-300',
  sky: 'bg-gradient-to-br from-sky-500/25 to-blue-400/15 text-sky-600 ring-sky-500/25 dark:text-sky-300',
  warning: 'bg-gradient-to-br from-amber-500/25 to-orange-400/15 text-amber-600 ring-amber-500/25 dark:text-amber-300',
  danger: 'bg-gradient-to-br from-rose-500/25 to-pink-400/15 text-rose-600 ring-rose-500/25 dark:text-rose-300',
}

/** Lớp sắc loãng nhẹ phủ góc thẻ để 4 KPI có sắc thái riêng, không đơn điệu 1 màu xanh. */
const TONE_WASH: Record<KpiTone, string> = {
  teal: 'from-teal-500/[0.08] via-transparent to-emerald-500/[0.04] dark:from-teal-400/[0.10] dark:to-transparent',
  accent: 'from-orange-500/[0.08] via-transparent to-amber-500/[0.05] dark:from-orange-400/[0.10] dark:to-transparent',
  indigo: 'from-indigo-500/[0.09] via-transparent to-rose-500/[0.05] dark:from-indigo-400/[0.11] dark:to-transparent',
  sky: 'from-sky-500/[0.08] via-transparent to-cyan-500/[0.05] dark:from-sky-400/[0.10] dark:to-transparent',
  warning: 'from-amber-500/[0.09] via-transparent to-orange-500/[0.05] dark:from-amber-400/[0.11] dark:to-transparent',
  danger: 'from-rose-500/[0.09] via-transparent to-indigo-500/[0.05] dark:from-rose-400/[0.11] dark:to-transparent',
}

const TONE_STROKE: Record<KpiTone, string> = {
  teal: '#14b8a6',
  accent: '#f97316',
  indigo: '#f43f5e',
  sky: '#38bdf8',
  warning: '#f59e0b',
  danger: '#f43f5e',
}

const SPARK_LINE: Record<NonNullable<KpiCardProps['sparkline']>, string> = {
  up: 'M2 30 C16 27, 22 18, 36 20 C50 22, 60 11, 78 5',
  steady: 'M2 22 C18 16, 28 24, 44 17 C58 11, 66 18, 78 13',
  down: 'M2 10 C18 13, 28 22, 42 18 C56 14, 64 26, 78 30',
}

const SPARK_AREA: Record<NonNullable<KpiCardProps['sparkline']>, string> = {
  up: 'M2 30 C16 27, 22 18, 36 20 C50 22, 60 11, 78 5 L78 36 L2 36 Z',
  steady: 'M2 22 C18 16, 28 24, 44 17 C58 11, 66 18, 78 13 L78 36 L2 36 Z',
  down: 'M2 10 C18 13, 28 22, 42 18 C56 14, 64 26, 78 30 L78 36 L2 36 Z',
}

/** Thẻ chỉ số KPI hiện đại: icon tròn chuyển sắc bên trái, lớp sắc loãng dịu, số lớn tabular-nums không cắt chữ, area-sparkline góc dưới phải. */
export function KpiCard({ title, icon: Icon, value, caption, tone = 'teal', sparkline = 'up' }: KpiCardProps) {
  const gradId = useId().replace(/:/g, '')
  const loading = value === null
  const strokeColor = TONE_STROKE[tone]

  return (
    <Card
      aria-busy={loading}
      className={cn(
        'relative overflow-hidden bg-gradient-to-br transition-all duration-fast hover:-translate-y-0.5 hover:border-primary/35 hover:shadow-md',
        TONE_WASH[tone],
      )}
    >
      {/* Mini filled area sparkline mềm mại góc dưới phải (nằm dưới chữ, không bao giờ cắt số KPI) */}
      {!loading ? (
        <svg
          viewBox="0 0 80 36"
          preserveAspectRatio="none"
          className="pointer-events-none absolute bottom-0 right-0 h-11 w-24 opacity-60 dark:opacity-75"
          fill="none"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={`kpi-${gradId}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={strokeColor} stopOpacity="0.28" />
              <stop offset="100%" stopColor={strokeColor} stopOpacity="0" />
            </linearGradient>
          </defs>
          <path d={SPARK_AREA[sparkline]} fill={`url(#kpi-${gradId})`} />
          <path
            d={SPARK_LINE[sparkline]}
            stroke={strokeColor}
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      ) : null}

      <CardContent className="relative z-10 flex items-center gap-3 p-3.5 sm:gap-3.5 sm:p-5">
        <span
          className={cn(
            'flex h-10 w-10 shrink-0 items-center justify-center rounded-full shadow-xs ring-1 ring-inset sm:h-12 sm:w-12',
            TONE_ICON[tone],
          )}
        >
          <Icon className="h-5 w-5" aria-hidden="true" />
        </span>

        <div className="min-w-0 flex-1 space-y-0.5">
          <p className="truncate text-xs font-semibold text-muted-foreground">{title}</p>
          {loading ? (
            <>
              <Skeleton className="mt-1 h-7 w-28" />
              <Skeleton className="mt-1 h-3.5 w-36" />
              <span className="sr-only">Đang tải</span>
            </>
          ) : (
            <>
              <p className="whitespace-nowrap text-lg font-extrabold tabular-nums tracking-tight text-foreground sm:text-xl 2xl:text-[22px]">
                {value}
              </p>
              {caption ? <div className="truncate text-xs text-muted-foreground">{caption}</div> : null}
            </>
          )}
        </div>
      </CardContent>
    </Card>
  )
}
