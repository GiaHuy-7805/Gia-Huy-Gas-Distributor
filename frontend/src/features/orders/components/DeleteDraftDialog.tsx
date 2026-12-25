import { useState } from 'react'
import { getErrorMessage } from '../../../shared/api/errors'
import { Button, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '../../../shared/ui'
import { orderRecordsService } from '../services/orderRecordsService'
import type { OrderDetail, OrderViewer } from '../types'

export function DeleteDraftDialog({ order, viewer, onClose, onDeleted }: { order: { id: string; code: string }; viewer: OrderViewer; onClose: () => void; onDeleted: (order: OrderDetail) => void }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const remove = async () => {
    setBusy(true)
    try {
      onDeleted(await orderRecordsService.cancel(order.id, { reason: '' }, viewer))
    } catch (caught) {
      setError(getErrorMessage(caught, 'Không xóa được đơn.'))
      setBusy(false)
    }
  }
  return (
    <Dialog open onOpenChange={(open) => { if (!open && !busy) onClose() }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Xóa đơn nháp {order.code}?</DialogTitle>
          <DialogDescription>Đơn chuyển sang Đã hủy. Tồn kho và công nợ không đổi.</DialogDescription>
        </DialogHeader>
        {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
        <DialogFooter>
          <Button type="button" variant="outline" disabled={busy} onClick={onClose}>Quay lại</Button>
          <Button type="button" variant="destructive" disabled={busy} onClick={() => void remove()}>Xóa nháp</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
