import { Loader2 } from 'lucide-react'
import { useState } from 'react'
import { getErrorMessage } from '../../../shared/api/errors'
import { formatQuantity, formatVnd } from '../../../shared/utils/format'
import { Button, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '../../../shared/ui'
import { describeShellEffect, stockQuantities } from '../shellEffects'
import { orderRecordsService } from '../services/orderRecordsService'
import type { OrderDetail, OrderViewer } from '../types'
import { ImpactList } from '../../../shared/components/ImpactList'

interface CompleteOrderDialogProps {
  order: OrderDetail
  viewer: OrderViewer
  open: boolean
  onOpenChange: (open: boolean) => void
  onCompleted: (order: OrderDetail) => void
}

/** UC-13, BR-17, BR-19: hoàn thành đơn là lúc trừ tồn, ghi vỏ, ghi doanh thu và phát hành hóa đơn. */
export function CompleteOrderDialog({ order, viewer, open, onOpenChange, onCompleted }: CompleteOrderDialogProps) {
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const { fullCylinders, otherItems } = stockQuantities(order)

  const stock = [fullCylinders > 0 ? `${formatQuantity(fullCylinders)} bình đầy` : null, otherItems > 0 ? `${formatQuantity(otherItems)} mặt hàng khác` : null].filter(Boolean).join(' và ')
  const shellText = describeShellEffect(order)
  const shellItems = shellText ? [shellText] : []

  const handleOpenChange = (next: boolean) => {
    if (submitting) return
    if (!next) setError(null)
    onOpenChange(next)
  }

  const confirm = async () => {
    setSubmitting(true)
    setError(null)
    try {
      onCompleted(await orderRecordsService.complete(order.id, viewer))
      onOpenChange(false)
    } catch (caught) {
      setError(getErrorMessage(caught, 'Không hoàn thành được đơn hàng.'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Hoàn thành đơn {order.code}?</DialogTitle>
          <DialogDescription>Sau khi hoàn thành, đơn được ghi nhận vào kho, vỏ và doanh thu, hóa đơn được phát hành và không sửa được.</DialogDescription>
        </DialogHeader>
        <div className="mt-4 space-y-3">
          <ImpactList
            title="Hệ thống sẽ thực hiện"
            items={[
              <>Trừ tồn kho: {stock}. Nếu không đủ tồn, hệ thống chặn và báo lỗi.</>,
              <>Ghi nhận doanh thu tiền hàng <strong>{formatVnd(order.goodsAmount)}</strong>{order.shellChargeAmount > 0 ? <>; tiền vỏ tính sẵn <strong>{formatVnd(order.shellChargeAmount)}</strong>{order.shellAdjustments.length > 0 ? ', đã điều chỉnh theo xác nhận vỏ.' : '.'}</> : '.'}</>,
              order.debtAmount > 0 ? <>Ghi nhận công nợ còn lại <strong>{formatVnd(order.debtAmount)}</strong> của khách.</> : 'Đơn không còn khoản nợ.',
              'Phát hành hóa đơn có số hiệu riêng; hóa đơn đã phát hành không sửa được (sai sót xử lý bằng hủy đơn và lập lại).',
            ]}
          />
          {shellItems.length > 0 ? <ImpactList title="Vỏ bình" items={shellItems} /> : null}
          {error ? <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">{error}</p> : null}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => handleOpenChange(false)} disabled={submitting}>Quay lại</Button>
          <Button onClick={confirm} disabled={submitting}>
            {submitting ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
            Hoàn thành đơn
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
