import { cva, type VariantProps } from 'class-variance-authority'
import { CircleAlert, CircleCheck, Info, TriangleAlert, type LucideIcon } from 'lucide-react'
import type { HTMLAttributes } from 'react'
import { cn } from './utils'

const alertVariants = cva('flex items-start gap-3 rounded-lg border p-3 text-sm', {
  variants: {
    variant: {
      info: 'border-info/30 bg-info-soft text-foreground [&>svg]:text-info',
      success: 'border-success/30 bg-success-soft text-foreground [&>svg]:text-success',
      warning: 'border-warning/35 bg-warning-soft text-foreground [&>svg]:text-warning',
      destructive: 'border-destructive/30 bg-destructive/10 text-foreground [&>svg]:text-destructive',
    },
  },
  defaultVariants: { variant: 'info' },
})

const ICONS: Record<NonNullable<VariantProps<typeof alertVariants>['variant']>, LucideIcon> = {
  info: Info,
  success: CircleCheck,
  warning: TriangleAlert,
  destructive: CircleAlert,
}

export interface AlertProps extends Omit<HTMLAttributes<HTMLDivElement>, 'title'>, VariantProps<typeof alertVariants> {
  title?: string
}

/** Thông báo trong trang. `destructive` và `warning` dùng role="alert" để trình đọc màn hình đọc ngay. */
export function Alert({ className, variant = 'info', title, children, ...props }: AlertProps) {
  const Icon = ICONS[variant ?? 'info']
  const urgent = variant === 'destructive' || variant === 'warning'
  return (
    <div role={urgent ? 'alert' : 'status'} className={cn(alertVariants({ variant }), className)} {...props}>
      <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <div className="min-w-0 flex-1 space-y-1">
        {title ? <p className="font-semibold">{title}</p> : null}
        {children ? <div className="text-muted-foreground [&_strong]:text-foreground">{children}</div> : null}
      </div>
    </div>
  )
}
