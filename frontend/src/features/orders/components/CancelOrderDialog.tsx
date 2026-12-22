import { Loader2 } from 'lucide-react'
import { useState } from 'react'
import { ApiError } from '../../../shared/api/ApiError'
import { getErrorMessage } from '../../../shared/api/errors'
import { Button, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, Label, Textarea } from '../../../shared/ui'
import { orderRecordsService } from '../services/orderRecordsService'
import type { OrderDetail, OrderViewer } from '../types'
import { ImpactList } from '../../../shared/components/ImpactList'

interface CancelOrderDialogProps {
  order: OrderDetail
  viewer: OrderViewer
  open: boolean
  onOpenChange: (open: boolean) => void
  onCancelled: (order: OrderDetail) => void
}

/** Chỉ hủy đơn DRAFT. Đơn COMPLETED không bao giờ được hủy hoặc đảo ngược. */
export function CancelOrderDialog({ order, viewer, open, onOpenChange, onCancelled }: CancelOrderDialogProps) {
  const [reason, setReason] = useState('')
  const [reasonError, setReasonError] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const reset = () => {
    setReason('')
    setReasonError(null)
    setError(null)
  }
  const handleOpenChange = (next: boolean) => {
    if (submitting) return
    if (!next) reset()
    onOpenChange(next)
  }

  const impacts = [
    'Đơn nháp chưa hoàn thành nên chưa trừ tồn kho, chưa chốt vỏ, công nợ hoặc hóa đơn chính thức.',
    order.paidAmount > 0 ? `Đã xác nhận nhận ${order.paidAmount.toLocaleString('vi-VN')}đ: quản lý cần đối chiếu và xử lý với khách thủ công.` : 'Chưa ghi nhận tiền thực nhận trên đơn này.',
    'Đơn chuyển sang trạng thái Đã hủy và được giữ trong lịch sử; thao tác được ghi nhật ký.',
  ]

  const confirm = async () => {
    setSubmitting(true)
    setError(null)
    setReasonError(null)
    try {
      onCancelled(await orderRecordsService.cancel(order.id, { reason: reason.trim() }, viewer))
      reset()
      onOpenChange(false)
    } catch (caught) {
      const fieldError = caught instanceof ApiError ? caught.fieldErrors.reason : undefined
      if (fieldError) setReasonError(fieldError)
      else setError(getErrorMessage(caught, 'Không hủy được đơn hàng.'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Hủy đơn nháp {order.code}?</DialogTitle>
          <DialogDescription>Chỉ đơn nháp mới được hủy. Đơn COMPLETED không bao giờ được hủy.</DialogDescription>
        </DialogHeader>
        <div className="mt-4 space-y-3">
          <ImpactList title="Tác động khi hủy" tone="danger" items={impacts} />
          <div className="space-y-1.5">
            <Label htmlFor="cancel-reason">Lý do hủy <span className="font-normal text-muted-foreground">(không bắt buộc)</span></Label>
            <Textarea
              id="cancel-reason"
              value={reason}
              maxLength={500}
              onChange={(event) => { setReason(event.target.value); if (reasonError) setReasonError(null) }}
              aria-invalid={reasonError ? true : undefined}
              aria-describedby={reasonError ? 'cancel-reason-error' : undefined}
              placeholder="Ví dụ: khách đổi ý, nhập sai thông tin..."
            />
            {reasonError ? <p id="cancel-reason-error" role="alert" className="text-sm text-destructive">{reasonError}</p> : null}
          </div>
          {error ? <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">{error}</p> : null}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => handleOpenChange(false)} disabled={submitting}>Giữ đơn</Button>
          <Button variant="destructive" onClick={confirm} disabled={submitting || order.status !== 'NHAP'}>
            {submitting ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
            Hủy đơn nháp
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
