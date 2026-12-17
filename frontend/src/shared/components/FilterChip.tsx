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
        'inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-full border px-3 text-xs font-semibold transition-colors duration-fast focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
        pressed ? 'border-primary bg-primary/10 text-primary' : 'border-input bg-card text-foreground hover:bg-muted',
      )}
    >
      {children}
      {count !== undefined ? (
        <span className={cn('tabular-nums', pressed ? 'text-primary' : 'text-muted-foreground')}>{count}</span>
      ) : null}
    </button>
  )
}
