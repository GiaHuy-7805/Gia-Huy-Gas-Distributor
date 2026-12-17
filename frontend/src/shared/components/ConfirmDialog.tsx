import { Loader2, TriangleAlert } from 'lucide-react'
import type { ReactNode } from 'react'
import { Button, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '../ui'

interface ConfirmDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  /** Mô tả hành động và tác động; phải nói rõ điều gì sẽ xảy ra. */
  description: ReactNode
  /** Nội dung bổ sung như bảng so sánh giá trị cũ → mới hoặc chi tiết tác động. */
  children?: ReactNode
  confirmLabel: string
  cancelLabel?: string
  /** `true` cho hành động nguy hiểm (nút đỏ). */
  destructive?: boolean
  loading?: boolean
  /** Khóa nút xác nhận khi dữ liệu chưa hợp lệ. */
  confirmDisabled?: boolean
  /** Lỗi trả về từ lần xác nhận trước, hiển thị ngay trong hộp thoại. */
  errorMessage?: string | null
  onConfirm: () => void
}

/** Hộp thoại xác nhận dùng chung cho thao tác nguy hiểm và xác nhận thay đổi có tác động. */
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  children,
  confirmLabel,
  cancelLabel = 'Quay lại',
  destructive = false,
  loading = false,
  confirmDisabled = false,
  errorMessage,
  onConfirm,
}: ConfirmDialogProps) {
  return (
    <Dialog open={open} onOpenChange={(next) => (loading ? undefined : onOpenChange(next))}>
      <DialogContent>
        <DialogHeader>
          <div className="flex items-center gap-3">
            {destructive ? (
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-destructive/10 text-destructive">
                <TriangleAlert className="h-5 w-5" aria-hidden="true" />
              </span>
            ) : null}
            <DialogTitle>{title}</DialogTitle>
          </div>
          <DialogDescription asChild>
            <div className="space-y-2">{description}</div>
          </DialogDescription>
        </DialogHeader>

        {children ? <div className="mt-4">{children}</div> : null}

        {errorMessage ? (
          <p role="alert" className="mt-4 rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
            {errorMessage}
          </p>
        ) : null}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={loading}>
            {cancelLabel}
          </Button>
          <Button variant={destructive ? 'destructive' : 'default'} onClick={onConfirm} disabled={loading || confirmDisabled}>
            {loading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
            {confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
