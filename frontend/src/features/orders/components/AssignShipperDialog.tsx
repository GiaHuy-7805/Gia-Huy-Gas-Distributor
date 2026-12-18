import { Loader2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { getErrorMessage } from '../../../shared/api/errors'
import { FormField } from '../../../shared/components/FormField'
import { Button, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../../shared/ui'
import { deliveryPersonService } from '../services/deliveryPersonService'
import { orderRecordsService } from '../services/orderRecordsService'
import type { DeliveryPerson, OrderDetail, OrderSummary, OrderViewer } from '../types'

const STORE = '__store__'

interface AssignShipperDialogProps {
  order: OrderSummary
  viewer: OrderViewer
  onClose: () => void
  onAssigned: (order: OrderDetail) => void
}

/**
 * Gán hoặc đổi tên người giao ở Danh sách đơn (form tạo đơn không gán). Danh sách lấy từ DeliveryPerson directory,
 * chỉ người đang làm. Người giao không có tài khoản. Mount mới cho mỗi lần mở.
 */
export function AssignShipperDialog({ order, viewer, onClose, onAssigned }: AssignShipperDialogProps) {
  const [shippers, setShippers] = useState<DeliveryPerson[] | null>(null)
  const [value, setValue] = useState(order.shipper?.id ?? STORE)
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    let cancelled = false
    deliveryPersonService.list({ activeOnly: true })
      .then((list) => { if (!cancelled) setShippers(list) })
      .catch((caught: unknown) => { if (!cancelled) setError(getErrorMessage(caught, 'Không tải được danh sách người giao.')) })
    return () => { cancelled = true }
  }, [])

  // Người giao hiện tại đã nghỉ vẫn hiện để biết đang gán cho ai, nhưng chỉ chọn lại được người đang làm.
  const unchanged = value === (order.shipper?.id ?? STORE)

  const submit = async () => {
    setSubmitting(true)
    setError(null)
    try {
      onAssigned(await orderRecordsService.assignShipper(order.id, { shipperId: value === STORE ? null : value }, viewer))
    } catch (caught) {
      setError(getErrorMessage(caught, 'Không gán được người giao.'))
      setSubmitting(false)
    }
  }

  return (
    <Dialog open onOpenChange={(open) => (!open && !submitting ? onClose() : undefined)}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Gán người giao · {order.code}</DialogTitle>
          <DialogDescription>{order.customer.name}. Người giao chỉ là tên trong danh sách, không có tài khoản.</DialogDescription>
        </DialogHeader>
        <div className="mt-4 space-y-3">
          <FormField id="assign-shipper" label="Người giao">
            {(control) => (
              <Select value={value} onValueChange={setValue} disabled={!shippers || submitting}>
                <SelectTrigger {...control}><SelectValue placeholder="Đang tải…" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={STORE}>{order.fulfillment === 'GIAO_TAN_NOI' ? 'Chưa gán người giao' : 'Tại cửa hàng (không giao)'}</SelectItem>
                  {order.shipper && !shippers?.some((item) => item.id === order.shipper?.id) ? (
                    <SelectItem value={order.shipper.id} disabled>{order.shipper.fullName} (đã nghỉ)</SelectItem>
                  ) : null}
                  {(shippers ?? []).map((item) => <SelectItem key={item.id} value={item.id}>{item.fullName}</SelectItem>)}
                </SelectContent>
              </Select>
            )}
          </FormField>
          {error ? <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">{error}</p> : null}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={submitting}>Quay lại</Button>
          <Button onClick={submit} disabled={submitting || !shippers || unchanged}>
            {submitting ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
            Lưu người giao
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}