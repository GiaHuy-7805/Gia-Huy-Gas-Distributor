import { useEffect, useState } from 'react'
import { getErrorMessage } from '../../../shared/api/errors'
import { orderRecordsService } from '../services/orderRecordsService'
import type { OrderDetail, OrderSummary, OrderViewer } from '../types'
import { CompleteOrderDialog } from './CompleteOrderDialog'

interface CompleteOrderFromListProps {
  order: OrderSummary
  viewer: OrderViewer
  onClose: () => void
  onCompleted: (order: OrderDetail) => void
  onLoadError: (message: string) => void
}

/** Danh sách chỉ có bản tóm tắt; tải chi tiết đơn rồi mở hộp thoại hoàn thành dùng chung với trang Chi tiết. */
export function CompleteOrderFromList({ order, viewer, onClose, onCompleted, onLoadError }: CompleteOrderFromListProps) {
  const [detail, setDetail] = useState<OrderDetail | null>(null)

  useEffect(() => {
    let cancelled = false
    orderRecordsService.get(order.id, viewer)
      .then((loaded) => { if (!cancelled) setDetail(loaded) })
      .catch((caught: unknown) => {
        if (cancelled) return
        onLoadError(getErrorMessage(caught, 'Không tải được đơn để hoàn thành.'))
        onClose()
      })
    return () => { cancelled = true }
    // onLoadError/onClose là hàm của trang cha, đổi mỗi lần render; chỉ cần tải lại khi đổi đơn.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [order.id, viewer])

  if (!detail) return null
  return (
    <CompleteOrderDialog
      order={detail}
      viewer={viewer}
      open
      onOpenChange={(open) => { if (!open) onClose() }}
      onCompleted={onCompleted}
    />
  )
}