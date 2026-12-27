import { Slot } from '@radix-ui/react-slot'
import { cva, type VariantProps } from 'class-variance-authority'
import type { ButtonHTMLAttributes } from 'react'
import { cn } from './utils'

const buttonVariants = cva(
  'inline-flex select-none items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-semibold transition-all duration-fast hover:-translate-y-[0.5px] active:translate-y-0 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-50',
  {
    variants: {
      variant: {
        default:
          'bg-gradient-to-b from-primary to-primary-hover text-primary-foreground shadow-[0_2px_10px_-2px_hsl(var(--primary)/0.45)] hover:shadow-[0_6px_16px_-3px_hsl(var(--primary)/0.5)] hover:brightness-105',
        accent:
          'bg-gradient-to-b from-accent to-accent/90 text-accent-foreground shadow-[0_2px_10px_-2px_hsl(var(--accent)/0.45)] hover:shadow-[0_6px_16px_-3px_hsl(var(--accent)/0.55)] hover:brightness-105',
        destructive:
          'bg-gradient-to-b from-destructive to-destructive/90 text-destructive-foreground shadow-[0_2px_10px_-2px_hsl(var(--destructive)/0.38)] hover:brightness-105',
        outline:
          'border border-border/90 bg-card/95 text-foreground shadow-xs hover:border-primary/45 hover:bg-primary/[0.06] hover:text-primary dark:bg-card/80 dark:hover:bg-primary/15',
        secondary:
          'border border-border/50 bg-secondary/90 text-secondary-foreground shadow-xs hover:bg-secondary hover:border-primary/30',
        ghost: 'text-foreground hover:bg-primary/10 hover:text-primary dark:hover:bg-white/[0.08]',
        link: 'text-primary underline-offset-4 hover:underline hover:translate-y-0',
      },
      size: {
        default: 'h-9 px-4 py-2',
        sm: 'h-8 rounded-lg px-3 text-xs',
        lg: 'h-11 rounded-xl px-6 text-base',
        icon: 'h-9 w-9 rounded-xl',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
)

export interface ButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean
}

export function Button({
  asChild = false,
  className,
  size,
  variant,
  ...props
}: ButtonProps) {
  const Component = asChild ? Slot : 'button'

  return (
    <Component
      className={cn(buttonVariants({ size, variant }), className)}
      {...props}
    />
  )
}

export { buttonVariants }
