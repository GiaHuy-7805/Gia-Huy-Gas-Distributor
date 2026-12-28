import type { ReactNode } from 'react'
import { cn } from '../ui'
import { SubPageHeader } from './SubPageHeader'

interface PageHeaderProps {
  title: ReactNode
  /** Mô tả ngắn dưới tiêu đề. */
  description?: ReactNode
  /** Vùng nút hành động của trang (ví dụ "Tạo đơn mới"); xuống dưới tiêu đề trên màn hình hẹp. */
  actions?: ReactNode
  className?: string
  back?: { to: string; label: string }
}

/** Đầu trang nội dung dùng chung: tiêu đề (h1), mô tả và action slot. Khi có `back` sẽ dùng chung SubPageHeader chuẩn toàn hệ thống. */
export function PageHeader({ title, description, actions, className, back }: PageHeaderProps) {
  if (back) {
    return (
      <SubPageHeader
        parentLabel={back.label}
        parentTo={back.to}
        title={title}
        meta={description ? <span className="text-xs text-muted-foreground sm:text-sm">{description}</span> : undefined}
        actions={actions}
        className={cn('mb-4 sm:mb-5', className)}
      />
    )
  }

  return (
    <header className={cn('mb-4 flex flex-col gap-2.5 sm:mb-5 sm:flex-row sm:items-center sm:justify-between', className)}>
      <div className="min-w-0 space-y-1">
        <h1 className="text-xl font-bold tracking-tight sm:text-2xl">{title}</h1>
        {description ? <p className="max-w-3xl text-xs leading-relaxed text-muted-foreground sm:text-sm">{description}</p> : null}
      </div>
      {actions ? <div className="flex w-full shrink-0 flex-wrap items-center gap-2 sm:w-auto">{actions}</div> : null}
    </header>
  )
}
