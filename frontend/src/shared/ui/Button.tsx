import { Slot } from '@radix-ui/react-slot'
import { cva, type VariantProps } from 'class-variance-authority'
import type { ButtonHTMLAttributes } from 'react'
import { cn } from './utils'

const buttonVariants = cva(
  'inline-flex select-none items-center justify-center gap-1.5 whitespace-nowrap rounded-md text-sm font-medium transition-colors duration-fast focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50',
  {
    variants: {
      variant: {
        default: 'bg-primary text-primary-foreground shadow-xs hover:bg-primary-hover',
        accent: 'bg-accent text-accent-foreground shadow-xs hover:opacity-90',
        destructive: 'bg-destructive text-destructive-foreground shadow-xs hover:opacity-90',
        outline: 'border border-input bg-card text-foreground hover:border-primary hover:text-primary',
        secondary: 'border border-border bg-secondary text-secondary-foreground hover:border-primary/40 hover:text-primary',
        ghost: 'text-foreground hover:bg-muted',
        link: 'text-primary hover:underline',
      },
      size: {
        default: 'h-8 px-3.5 py-1',
        sm: 'h-7 rounded-md px-2.5 text-xs',
        lg: 'h-10 rounded-md px-5 text-sm',
        icon: 'h-8 w-8 rounded-md',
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

export function Button({ asChild = false, className, size, variant, ...props }: ButtonProps) {
  const Component = asChild ? Slot : 'button'
  return <Component className={cn(buttonVariants({ size, variant }), className)} {...props} />
}

export { buttonVariants }
