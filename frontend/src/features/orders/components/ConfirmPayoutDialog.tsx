import { Loader2 } from 'lucide-react'
import { useState } from 'react'
import { getErrorMessage } from '../../../shared/api/errors'
import { formatVnd } from '../../../shared/utils/format'
import { Button, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '../../../shared/ui'
import { orderRecordsService } from '../services/orderRecordsService'
import type { OrderDetail, OrderSummary, OrderViewer } from '../types'

interface ConfirmPayoutDialogProps {
  order: OrderSummary
  viewer: OrderViewer
  onClose: () => void
  onConfirmed: (order: OrderDetail) => void
}

/**
 * Nút "Trả khách": tiền thu mua vỏ lớn hơn số khách phải trả nên cửa hàng trả lại phần chênh. Khoản riêng, không phải
 * payment âm, không phải công nợ, không phải tiền cọc. Mount mới cho mỗi lần mở.
 */
export function ConfirmPayoutDialog({ order, viewer, onClose, onConfirmed }: ConfirmPayoutDialogProps) {
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const submit = async () => {
    setSubmitting(true)
    setError(null)
    try {
      onConfirmed(await orderRecordsService.confirmStorePayout(order.id, viewer))
    } catch (caught) {
      setError(getErrorMessage(caught, 'Không xác nhận được khoản trả khách.'))
      setSubmitting(false)
    }
  }
  return (
    <Dialog open onOpenChange={(open) => { if (!open && !submitting) onClose() }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Trả tiền cho khách · {order.code}</DialogTitle>
          <DialogDescription>{order.customer.name}. Tiền thu mua vỏ lớn hơn số khách phải trả, cửa hàng trả lại phần chênh.</DialogDescription>
        </DialogHeader>
        <p className="mt-4 text-sm">Số tiền cửa hàng trả khách: <strong className="text-lg tabular-nums">{formatVnd(order.storePayoutAmount)}</strong></p>
        {error ? <p role="alert" className="mt-3 rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">{error}</p> : null}
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={submitting}>Quay lại</Button>
          <Button onClick={submit} disabled={submitting}>
            {submitting ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
            Đã trả {formatVnd(order.storePayoutAmount)} cho khách
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
