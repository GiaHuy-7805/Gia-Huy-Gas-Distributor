import type { ReactNode } from 'react'
import { cn } from '../ui'

interface FilterChipProps {
  pressed: boolean
  onClick: () => void
  count?: number
  title?: string
  children: ReactNode
}

/** Nút lọc dạng chip; `aria-pressed` cho trình đọc màn hình. */
export function FilterChip({ pressed, onClick, count, title, children }: FilterChipProps) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      title={title}
      onClick={onClick}
      className={cn(
        'inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-full border px-3.5 text-xs font-semibold transition-all duration-fast focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
        pressed
          ? 'border-primary bg-gradient-to-b from-primary to-primary-hover text-primary-foreground shadow-[0_2px_8px_-2px_hsl(var(--primary)/0.45)]'
          : 'border-border/90 bg-card/95 text-foreground shadow-xs hover:border-primary/40 hover:bg-primary/[0.06] hover:text-primary dark:bg-card/80',
      )}
    >
      {children}
      {count !== undefined ? (
        <span className={cn('tabular-nums', pressed ? 'text-primary-foreground/90' : 'text-muted-foreground')}>{count}</span>
      ) : null}
    </button>
  )
}
