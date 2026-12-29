import type { ComponentPropsWithRef } from 'react'
import { cn } from './utils'

export interface InputProps extends ComponentPropsWithRef<'input'> {}

export function Input({ className, type = 'text', ...props }: InputProps) {
  return (
    <input
      type={type}
      className={cn(
        'flex h-8 w-full rounded-md border border-input bg-card px-3 py-1 text-sm text-foreground transition-colors duration-fast placeholder:text-muted-foreground/75 hover:border-primary focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/20 disabled:cursor-not-allowed disabled:bg-muted disabled:opacity-70',
        className,
      )}
      {...props}
    />
  )
}
