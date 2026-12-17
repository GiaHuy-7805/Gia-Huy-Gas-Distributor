import { Inbox, Loader2, RotateCw } from 'lucide-react'
import type { ReactNode } from 'react'
import { getErrorMessage } from '../api/errors'
import { Button } from '../ui'
import { InlineNotice } from './InlineNotice'

/** Khối chờ tải dữ liệu, có nhãn cho trình đọc màn hình. */
export function LoadingBlock({ label = 'Đang tải dữ liệu…' }: { label?: string }) {
  return (
    <div role="status" aria-live="polite" className="space-y-3">
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin text-primary" aria-hidden="true" />
        {label}
      </div>
      <div className="h-10 animate-pulse rounded-md bg-muted" aria-hidden="true" />
      <div className="h-10 animate-pulse rounded-md bg-muted" aria-hidden="true" />
      <div className="h-10 w-2/3 animate-pulse rounded-md bg-muted" aria-hidden="true" />
    </div>
  )
}

/** Lỗi tải dữ liệu kèm nút thử lại. Với `NOT_IMPLEMENTED` thông báo nói rõ chức năng chưa được hỗ trợ. */
export function LoadErrorNotice({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  return (
    <InlineNotice
      variant="error"
      title="Không tải được dữ liệu"
      action={
        <Button variant="outline" size="sm" onClick={onRetry}>
          <RotateCw className="h-4 w-4" aria-hidden="true" />
          Thử lại
        </Button>
      }
    >
      {getErrorMessage(error)}
    </InlineNotice>
  )
}

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 px-4 py-10 text-center">
      <span className="flex h-11 w-11 items-center justify-center rounded-full bg-secondary text-muted-foreground">
        <Inbox className="h-5 w-5" aria-hidden="true" />
      </span>
      <p className="font-semibold">{title}</p>
      {children ? <p className="max-w-sm text-sm text-muted-foreground">{children}</p> : null}
    </div>
  )
}
