import { describeShellEffect } from '../shellEffects'
import { Card, CardContent, CardHeader, CardTitle } from '../../../shared/ui'
import type { OrderDetail } from '../types'
import { ShellStatusBadge } from './ShellStatusBadge'

export function OrderShellCard({ order }: { order: OrderDetail }) {
  const shell = order.shell
  if (!shell) return null
  return (
    <Card>
      <CardHeader>
        <CardTitle>Vỏ bình</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <ShellStatusBadge status={shell.status} />
          <span className="text-sm font-medium">{shell.quantity} vỏ</span>
          {shell.borrowedQuantity > 0 ? <span className="text-sm text-muted-foreground">· mượn {shell.borrowedQuantity}, đã trả {shell.returnedQuantity ?? 0}</span> : null}
        </div>
        <p className="text-sm text-muted-foreground">{describeShellEffect(order)}</p>
        {shell.note ? <p className="text-xs text-muted-foreground">Ghi chú: {shell.note}</p> : null}
      </CardContent>
    </Card>
  )
}
