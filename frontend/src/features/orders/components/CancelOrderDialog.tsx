import { Loader2 } from 'lucide-react'
import { useState } from 'react'
import { ApiError } from '../../../shared/api/ApiError'
import { getErrorMessage } from '../../../shared/api/errors'
import { formatQuantity, formatVnd } from '../../../shared/utils/format'
import { Button, Checkbox, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, Label, Textarea } from '../../../shared/ui'
import { describeShellReversal, stockQuantities } from '../shellEffects'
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

/** UC-19, BR-18: hủy đơn đã hoàn thành chỉ ADMIN/MANAGER, bắt buộc lý do, hoàn lại tồn/vỏ/công nợ. */
export function CancelOrderDialog({ order, viewer, open, onOpenChange, onCancelled }: CancelOrderDialogProps) {
  const completed = order.status === 'HOAN_THANH'
  const [reason, setReason] = useState('')
  const [acknowledged, setAcknowledged] = useState(false)
  const [reasonError, setReasonError] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const { fullCylinders, otherItems } = stockQuantities(order)

  const reset = () => {
    setReason('')
    setAcknowledged(false)
    setReasonError(null)
    setError(null)
  }
  const handleOpenChange = (next: boolean) => {
    if (submitting) return
    if (!next) reset()
    onOpenChange(next)
  }

  const impacts: string[] = completed
    ? [
        `Tồn kho: cộng lại ${[fullCylinders > 0 ? `${formatQuantity(fullCylinders)} bình đầy` : null, otherItems > 0 ? `${formatQuantity(otherItems)} mặt hàng khác` : null].filter(Boolean).join(' và ')}.`,
        order.debtAmount > 0 ? `Công nợ: khoản còn nợ ${formatVnd(order.debtAmount)} của khách được hoàn lại (không còn phải thu).` : 'Công nợ: đơn không còn khoản nợ nên không có gì phải hoàn lại.',
        order.paidAmount > 0 ? `Đã thu ${formatVnd(order.paidAmount)}: cần đối chiếu và xử lý với khách.` : 'Chưa thu tiền nào trên đơn này.',
        order.invoice ? `Hóa đơn ${order.invoice.number} đã phát hành và không sửa được; đơn bị hủy, nếu cần hãy lập đơn mới.` : 'Doanh thu của đơn bị gỡ khỏi báo cáo.',
        'Thao tác được ghi vào nhật ký: người hủy, thời gian và lý do.',
      ]
    : [
        'Đơn chưa hoàn thành nên chưa trừ tồn kho, chưa ghi nhận vỏ và doanh thu; không có gì phải hoàn lại.',
        order.paidAmount > 0 ? `Đã thu ${formatVnd(order.paidAmount)}: cần đối chiếu và xử lý với khách.` : 'Chưa thu tiền nào trên đơn này.',
        'Thao tác được ghi vào nhật ký.',
      ]
  const reversalText = completed ? describeShellReversal(order) : null
  const shellReversals = reversalText ? [reversalText] : []

  const confirm = async () => {
    const trimmed = reason.trim()
    if (completed && !trimmed) {
      setReasonError('Hủy đơn đã hoàn thành bắt buộc nhập lý do.')
      return
    }
    setSubmitting(true)
    setError(null)
    setReasonError(null)
    try {
      onCancelled(await orderRecordsService.cancel(order.id, { reason: trimmed }, viewer))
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
          <DialogTitle>Hủy đơn {order.code}?</DialogTitle>
          <DialogDescription>
            {completed ? 'Đơn đã hoàn thành. Hủy đơn sẽ hoàn lại tồn kho, vỏ và công nợ tương ứng và không thể khôi phục.' : 'Đơn nháp sẽ chuyển sang trạng thái Đã hủy và không thể khôi phục.'}
          </DialogDescription>
        </DialogHeader>
        <div className="mt-4 space-y-3">
          <ImpactList title="Tác động khi hủy" tone="danger" items={impacts} />
          {shellReversals.length > 0 ? <ImpactList title="Vỏ bình được hoàn lại" tone="danger" items={shellReversals} /> : null}

          <div className="space-y-1.5">
            <Label htmlFor="cancel-reason">Lý do hủy {completed ? <span className="text-destructive" aria-hidden="true">*</span> : <span className="font-normal text-muted-foreground">(không bắt buộc)</span>}</Label>
            <Textarea
              id="cancel-reason"
              value={reason}
              maxLength={500}
              onChange={(event) => { setReason(event.target.value); if (reasonError) setReasonError(null) }}
              aria-invalid={reasonError ? true : undefined}
              aria-describedby={reasonError ? 'cancel-reason-error' : undefined}
              placeholder="Ví dụ: nhập sai số lượng, khách đổi ý..."
            />
            {reasonError ? <p id="cancel-reason-error" role="alert" className="text-sm text-destructive">{reasonError}</p> : null}
          </div>

          {completed ? (
            <div className="flex items-start gap-2">
              <Checkbox id="cancel-ack" checked={acknowledged} onCheckedChange={(checked) => setAcknowledged(checked === true)} className="mt-0.5" />
              <Label htmlFor="cancel-ack" className="font-normal leading-snug">Tôi đã đọc các tác động trên và xác nhận hủy đơn đã hoàn thành này.</Label>
            </div>
          ) : null}
          {error ? <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">{error}</p> : null}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => handleOpenChange(false)} disabled={submitting}>Giữ đơn</Button>
          <Button variant="destructive" onClick={confirm} disabled={submitting || (completed && !acknowledged)}>
            {submitting ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
            Hủy đơn
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
