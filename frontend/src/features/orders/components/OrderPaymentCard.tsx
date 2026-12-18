import { formatDate, formatDateTime, formatVnd } from '../../../shared/utils/format'
import { Card, CardContent, CardDescription, CardHeader, CardTitle, StatusBadge } from '../../../shared/ui'
import type { OrderDetail } from '../types'

function debtPolicy(order: OrderDetail): string | null {
  if (order.status === 'HUY') return 'Đơn đã hủy: công nợ của đơn đã được hoàn lại.'
  if (order.debtAmount <= 0) return null
  if (order.customer.group === 'QUAN') {
    return order.debtDueDate ? `Khách quán thu nợ theo từng đơn. Hạn thanh toán: ${formatDate(order.debtDueDate)}.` : 'Khách quán thu nợ theo từng đơn.'
  }
  return order.debtPeriodDays ? `Khách lẻ thu nợ theo kỳ: khoản này được gộp vào kỳ thu nợ ${order.debtPeriodDays} ngày của khách.` : 'Khách lẻ thu nợ theo kỳ.'
}

export function OrderPaymentCard({ order }: { order: OrderDetail }) {
  const policy = debtPolicy(order)
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between gap-3">
          <CardTitle>Thanh toán và công nợ</CardTitle>
          {order.paymentStatus ? <StatusBadge status={order.paymentStatus} /> : null}
        </div>
        <CardDescription>Tiền do hệ thống tính; màn hình này chỉ hiển thị.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <dl className="grid grid-cols-3 gap-3 text-sm">
          <div><dt className="text-muted-foreground">Tổng phải thu</dt><dd className="mt-0.5 font-semibold tabular-nums">{formatVnd(order.totalAmount)}</dd></div>
          <div><dt className="text-muted-foreground">Đã thu</dt><dd className="mt-0.5 font-semibold tabular-nums">{formatVnd(order.paidAmount)}</dd></div>
          <div><dt className="text-muted-foreground">Còn nợ</dt><dd className={order.debtAmount > 0 ? 'mt-0.5 font-semibold tabular-nums text-status-credit' : 'mt-0.5 font-semibold tabular-nums'}>{formatVnd(order.debtAmount)}</dd></div>
        </dl>
        {order.storePayoutAmount > 0 ? (
          <p className="rounded-md bg-info-soft px-3 py-2 text-sm">
            Tiền thu mua vỏ lớn hơn số khách phải trả: cửa hàng trả lại khách <strong>{formatVnd(order.storePayoutAmount)}</strong>
            {order.storePayout ? ` (đã xác nhận trả lúc ${formatDateTime(order.storePayout.confirmedAt)})` : ' (chờ quản lý xác nhận đã trả)'}. Đây là khoản riêng, không phải công nợ hay tiền cọc.
          </p>
        ) : null}
        {policy ? <p className="rounded-md bg-muted px-3 py-2 text-sm text-muted-foreground">{policy}</p> : null}
        {order.payments.length > 0 ? (
          <ul className="divide-y rounded-lg border">
            {order.payments.map((payment) => (
              <li key={payment.id} className="flex flex-wrap items-start justify-between gap-2 px-3 py-2.5 text-sm">
                <div>
                  <p className="font-medium">{payment.method}</p>
                  <p className="text-xs text-muted-foreground">{formatDateTime(payment.paidAt)} · {payment.receivedBy.fullName}{payment.note ? ` · ${payment.note}` : ''}</p>
                </div>
                <span className="font-semibold tabular-nums">{formatVnd(payment.amount)}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">Chưa có khoản thanh toán nào.</p>
        )}
      </CardContent>
    </Card>
  )
}
