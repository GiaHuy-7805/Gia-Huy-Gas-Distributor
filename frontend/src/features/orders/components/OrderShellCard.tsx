import { describeShellEffect } from '../shellEffects'
import { Card, CardContent, CardDescription, CardHeader, CardTitle, StatusBadge } from '../../../shared/ui'
import type { OrderDetail } from '../types'

function stateNote(order: OrderDetail): string {
  if (order.status === 'NHAP') return 'Đơn nháp: quản lý xác nhận vỏ sau khi người giao về báo lại.'
  if (order.status === 'HOAN_THANH') return 'Đã ghi nhận khi hoàn thành đơn.'
  return order.cancellation?.cancelledFrom === 'HOAN_THANH'
    ? 'Đã hoàn lại khi hủy đơn.'
    : 'Chưa từng ghi nhận vì đơn bị hủy trước khi hoàn thành.'
}

export function OrderShellCard({ order }: { order: OrderDetail }) {
  const shell = order.shell
  if (!shell) return null
  return (
    <Card>
      <CardHeader>
        <CardTitle>Vỏ bình</CardTitle>
        <CardDescription>{stateNote(order)}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={shell.status} />
          <span className="text-sm font-medium">{shell.quantity} vỏ</span>
        </div>
        <p className="text-sm text-muted-foreground">{describeShellEffect(order)}</p>
        {shell.note ? <p className="text-xs text-muted-foreground">Ghi chú: {shell.note}</p> : null}
      </CardContent>
    </Card>
  )
}
