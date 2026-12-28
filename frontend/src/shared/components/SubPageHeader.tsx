import { ArrowLeft, ChevronRight } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useSmartBack } from '../hooks/useSmartBack'
import { Button, cn } from '../ui'

export interface SubPageHeaderProps {
  /** Nhãn trang cha trên breadcrumb (ví dụ: "Đơn hàng", "Sản phẩm", "Khách hàng"). */
  parentLabel: string
  /** Đường dẫn trang cha (dùng cho link breadcrumb và fallback khi mở thẳng URL). */
  parentTo: string
  /** Tiêu đề chính của trang con (mã đơn, tên sản phẩm, tên khách...). */
  title: ReactNode
  /** Class bổ sung cho thẻ h1 (ví dụ font-mono cho mã đơn). */
  titleClassName?: string
  /** Thông tin phụ nằm cùng dòng sau tiêu đề (badge trạng thái, mã, thời gian...). */
  meta?: ReactNode
  /** Cụm nút thao tác ở phía bên phải cùng dòng. */
  actions?: ReactNode
  /** Callback tùy chỉnh khi bấm nút quay lại hoặc breadcrumb (dùng cho form nội tuyến như Tạo đơn). */
  onBack?: () => void
  /** Cho phép phím Esc thoát nhanh (mặc định true). */
  enableEscape?: boolean
  /** Tạm tắt phím Esc (ví dụ khi đang có thay đổi chưa lưu). */
  disableEscape?: boolean
  className?: string
}

/**
 * Thanh đầu trang con dùng chung toàn hệ thống (1 hàng gọn duy nhất):
 * - Nút `[←]` kích thước chuẩn `h-9 w-9` dùng Smart Back (`navigate(-1)` có fallback).
 * - Breadcrumb bấm trực tiếp tên trang cha để về danh sách.
 * - Phím tắt `Esc` thoát nhanh không cần rê chuột.
 */
export function SubPageHeader({
  parentLabel,
  parentTo,
  title,
  titleClassName,
  meta,
  actions,
  onBack,
  enableEscape = true,
  disableEscape = false,
  className,
}: SubPageHeaderProps) {
  const goBack = useSmartBack({ fallbackTo: parentTo, onBack, enableEscape, disableEscape })

  return (
    <header className={cn('flex flex-wrap items-center justify-between gap-2.5 sm:gap-3', className)}>
      <div className="flex min-w-0 flex-1 items-center gap-2.5">
        <Button
          type="button"
          variant="outline"
          size="icon"
          onClick={goBack}
          aria-label={`Quay lại ${parentLabel}`}
          title={`Quay lại ${parentLabel} (Esc)`}
          className="h-9 w-9 shrink-0 rounded-xl bg-card shadow-xs hover:border-primary/45 hover:bg-primary/5 hover:text-primary"
        >
          <ArrowLeft className="h-[18px] w-[18px]" aria-hidden="true" />
        </Button>

        <nav aria-label="Đường dẫn trang" className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
          {onBack ? (
            <button
              type="button"
              onClick={onBack}
              className="rounded-md px-1.5 py-0.5 text-sm font-semibold text-muted-foreground transition-colors hover:bg-primary/10 hover:text-primary"
            >
              {parentLabel}
            </button>
          ) : (
            <Link
              to={parentTo}
              className="rounded-md px-1.5 py-0.5 text-sm font-semibold text-muted-foreground transition-colors hover:bg-primary/10 hover:text-primary"
            >
              {parentLabel}
            </Link>
          )}
          <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground/60" aria-hidden="true" />
          <h1 className={cn('text-lg font-bold tracking-tight sm:text-xl', titleClassName)}>{title}</h1>
          {meta}
        </nav>
      </div>

      {actions ? <div className="flex w-full shrink-0 flex-wrap items-center gap-2 sm:w-auto">{actions}</div> : null}
    </header>
  )
}
