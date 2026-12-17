import type { ComponentPropsWithRef } from 'react'
import { cn } from './utils'

export interface TextareaProps extends ComponentPropsWithRef<'textarea'> {}

export function Textarea({ className, rows = 3, ...props }: TextareaProps) {
  return (
    <textarea
      rows={rows}
      className={cn(
        'flex min-h-[5rem] w-full rounded-md border border-input bg-card px-3 py-2 text-sm text-foreground shadow-xs transition-colors duration-fast placeholder:text-muted-foreground hover:border-muted-foreground/50 focus-visible:border-ring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/20 disabled:cursor-not-allowed disabled:bg-muted disabled:opacity-70',
        className,
      )}
      {...props}
    />
  )
}
