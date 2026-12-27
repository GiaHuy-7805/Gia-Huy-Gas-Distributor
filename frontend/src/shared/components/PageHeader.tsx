import type { ReactNode } from 'react'
import { cn } from '../ui'
import { Link } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'

interface PageHeaderProps {
  title: ReactNode
  /** Mô tả ngắn dưới tiêu đề. */
  description?: ReactNode
  /** Vùng nút hành động của trang (ví dụ "Tạo đơn mới"); xuống dưới tiêu đề trên màn hình hẹp. */
  actions?: ReactNode
  className?: string
  back?: {to: string; label: string}
}

/** Đầu trang nội dung dùng chung: tiêu đề (h1), mô tả và action slot. Vùng nội dung là phần còn lại của trang. */
export function PageHeader({ title, description, actions, className, back }: PageHeaderProps) {
  return (
    <header className={cn('mb-4 flex flex-col gap-3 sm:mb-6 sm:flex-row sm:items-start sm:justify-between', className)}>
      <div className="min-w-0 space-y-1">
        {back ? (
          <Link
            to={back.to}
            className="mb-1.5 inline-flex items-center gap-1.5 rounded-lg border border-border/90 bg-card px-3 py-1.5 text-sm font-semibold text-foreground shadow-xs transition-colors hover:border-primary/40 hover:bg-primary/5 hover:text-primary"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" /> {back.label}
          </Link>
        ) : null}
        <h1 className="text-xl font-bold tracking-tight sm:text-2xl">{title}</h1>
        {description ? <p className="max-w-3xl text-xs leading-relaxed text-muted-foreground sm:text-sm">{description}</p> : null}
      </div>
      {actions ? <div className="flex w-full shrink-0 flex-wrap items-center gap-2 sm:w-auto">{actions}</div> : null}
    </header>
  )
}
