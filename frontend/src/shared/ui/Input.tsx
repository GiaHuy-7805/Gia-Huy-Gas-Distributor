import type { ComponentPropsWithRef } from 'react'
import { cn } from './utils'

export interface InputProps extends ComponentPropsWithRef<'input'> {}

export function Input({ className, type = 'text', ...props }: InputProps) {
  return (
    <input
      type={type}
      className={cn(
        'flex h-9 w-full rounded-xl border border-input bg-card/95 px-3 py-1.5 text-sm text-foreground shadow-xs transition-all duration-fast placeholder:text-muted-foreground/75 hover:border-primary/45 focus-visible:border-ring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/25 disabled:cursor-not-allowed disabled:bg-muted disabled:opacity-70 dark:bg-card/80',
        className,
      )}
      {...props}
    />
  )
}
