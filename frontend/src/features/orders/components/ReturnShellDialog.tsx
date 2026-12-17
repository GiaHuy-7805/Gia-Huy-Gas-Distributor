import { useState } from 'react'
import { getErrorMessage } from '../../../shared/api/errors'
import { Button, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, Input, Label } from '../../../shared/ui'
import { orderRecordsService } from '../services/orderRecordsService'
import type { OrderDetail, OrderSummary, OrderViewer } from '../types'

interface Props {
  order: OrderSummary
  viewer: OrderViewer
  onClose: () => void
  onReturned: (order: OrderDetail) => void
}

export function ReturnShellDialog({ order, viewer, onClose, onReturned }: Props) {
  const outstanding = order.shellOutstanding ?? 0
  const [quantity, setQuantity] = useState(String(outstanding))
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const submit = async () => {
    setSubmitting(true)
    setError(null)
    try {
      onReturned(await orderRecordsService.returnShell(order.id, Number(quantity), viewer))
    } catch (caught) {
      setError(getErrorMessage(caught, 'Không thu hồi được vỏ.'))
      setSubmitting(false)
    }
  }

  return (
    <Dialog open onOpenChange={(open) => (!open && !submitting ? onClose() : undefined)}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Thu hồi vỏ · {order.code}</DialogTitle>
          <DialogDescription>{order.customer.name} còn nợ {outstanding} vỏ.</DialogDescription>
        </DialogHeader>
        <div className="mt-4 space-y-2">
          <Label htmlFor="return-quantity">Số vỏ thu lại</Label>
          <Input id="return-quantity" type="number" min={1} max={outstanding} value={quantity} onChange={(event) => setQuantity(event.target.value)} disabled={submitting} />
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