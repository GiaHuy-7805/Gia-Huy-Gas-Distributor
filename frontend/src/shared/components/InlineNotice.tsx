import { CircleAlert, CircleCheck, Info, TriangleAlert, X, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { Button, cn } from '../ui'

type NoticeVariant = 'info' | 'success' | 'warning' | 'error'

const STYLES: Record<NoticeVariant, { box: string; icon: LucideIcon }> = {
  info: { box: 'bg-info-soft text-info', icon: Info },
  success: { box: 'bg-success-soft text-success', icon: CircleCheck },
  warning: { box: 'bg-warning-soft text-warning', icon: TriangleAlert },
  error: { box: 'bg-destructive/10 text-destructive', icon: CircleAlert },
}

interface InlineNoticeProps {
  variant: NoticeVariant
  title?: string
  children?: ReactNode
  action?: ReactNode
  onDismiss?: () => void
  className?: string
}

/** Thông báo ngay trong trang. `error` dùng role=alert (đọc ngay), còn lại role=status. */
export function InlineNotice({ variant, title, children, action, onDismiss, className }: InlineNoticeProps) {
  const { box, icon: Icon } = STYLES[variant]
  return (
    <div role={variant === 'error' ? 'alert' : 'status'} className={cn('flex items-start gap-3 rounded-lg border border-foreground/10 p-3 text-sm', box, className)}>
      <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <div className="min-w-0 flex-1 space-y-0.5">
        {title ? <p className="font-semibold">{title}</p> : null}
        {children ? <div className="text-foreground/80">{children}</div> : null}
      </div>
      {action}
      {onDismiss ? (
        <Button variant="ghost" size="icon" className="-m-1.5 h-7 w-7 text-current hover:bg-foreground/10" onClick={onDismiss} aria-label="Đóng thông báo">
          <X className="h-4 w-4" aria-hidden="true" />
        </Button>
      ) : null}
    </div>
  )
}
