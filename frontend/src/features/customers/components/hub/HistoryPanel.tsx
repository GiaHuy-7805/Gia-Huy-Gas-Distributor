import { Link } from 'react-router-dom'
import { EmptyState } from '../../../../shared/components/StateBlocks'
import { orderDetailPath } from '../../../../shared/config/paths'
import { StatusBadge } from '../../../../shared/ui'
import { formatDateTime, formatVnd } from '../../../../shared/utils/format'
import type { CustomerDetail } from '../../types'

export function HistoryPanel({ customer }: { customer: CustomerDetail }) {
  if (customer.orders.length === 0) return <EmptyState title="Chưa có đơn hàng" description="Đơn của khách sẽ xuất hiện ở đây sau khi lập đơn." />

  return (
    <ul aria-label="Đơn của khách" className="divide-y rounded-lg border">
      {customer.orders.map((order) => (
        <li key={order.id} className="space-y-1 p-3 text-sm">
          <div className="flex items-center justify-between gap-3">
            <Link to={orderDetailPath(order.id)} className="font-mono text-xs font-semibold text-primary hover:underline">{order.code}</Link>
            <StatusBadge status={order.status} />
          </div>
          <p className="text-xs text-muted-foreground">{formatDateTime(order.createdAt)}</p>
          <p>{order.lines.map((line) => `${line.quantity} × ${line.productName}`).join(', ')}</p>
          <p className="tabular-nums">
            Tổng <strong>{formatVnd(order.total)}</strong>
            {order.debt > 0 ? <span className="text-destructive">, còn nợ {formatVnd(order.debt)}</span> : null}
          </p>
        </li>
      ))}
    </ul>
  )
}
