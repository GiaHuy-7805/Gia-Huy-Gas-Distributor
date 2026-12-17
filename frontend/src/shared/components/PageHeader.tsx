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
    <header className={cn('mb-6 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between', className)}>
      <div className="min-w-0 space-y-1">
        {back ? (
          <Link to={back.to} className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" /> {back.label}
          </Link>
        ) : null}
        <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
        {description ? <p className="max-w-3xl text-sm text-muted-foreground">{description}</p> : null}
      </div>
      {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div> : null}
    </header>
  )
}
