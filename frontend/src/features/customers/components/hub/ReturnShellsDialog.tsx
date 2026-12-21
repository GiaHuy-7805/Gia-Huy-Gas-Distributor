import { useState } from 'react'
import { getErrorMessage } from '../../../../shared/api/errors'
import { Button, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, Input, Label } from '../../../../shared/ui'
import { orderRecordsService } from '../../../orders/services/orderRecordsService'
import type { OrderViewer } from '../../../orders/types'
import type { ReturnTarget } from './ShellPanel'

interface ReturnShellsDialogProps {
  target: ReturnTarget
  customerName: string
  viewer: OrderViewer
  onClose: () => void
  onReturned: (quantity: number) => void
}

/** Thu hồi vỏ mượn của một đơn qua `orderRecordsService.returnShell`; kiểm tra số lượng nằm ở service. */
export function ReturnShellsDialog({ target, customerName, viewer, onClose, onReturned }: ReturnShellsDialogProps) {
  const { debt, orderId } = target
  const [quantity, setQuantity] = useState(String(debt.outstandingQuantity))
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const submit = async () => {
    if (submitting) return
    setSubmitting(true)
    setError(null)
    try {
      await orderRecordsService.returnShell(orderId, Number(quantity), viewer)
      onReturned(Number(quantity))
    } catch (caught) {
      setError(getErrorMessage(caught, 'Không thu hồi được vỏ.'))
      setSubmitting(false)
    }
  }

  return (
    <Dialog open onOpenChange={(open) => (!open && !submitting ? onClose() : undefined)}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Thu hồi vỏ đơn {debt.orderCode}</DialogTitle>
          <DialogDescription>{customerName} còn nợ {debt.outstandingQuantity} vỏ.</DialogDescription>
        </DialogHeader>
        <div className="mt-4 space-y-2">
          <Label htmlFor="hub-return-quantity">Số vỏ thu lại</Label>
          <Input id="hub-return-quantity" type="number" min={1} max={debt.outstandingQuantity} value={quantity} onChange={(event) => setQuantity(event.target.value)} disabled={submitting} />
          {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={submitting}>Quay lại</Button>
          <Button onClick={submit} disabled={submitting}>Xác nhận thu hồi</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
