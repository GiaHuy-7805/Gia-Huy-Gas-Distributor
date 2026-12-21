import { Check, Copy } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { invoiceDetailPath } from '../../../shared/config/paths'
import { formatDateTime } from '../../../shared/utils/format'
import { Button, Card, CardContent, CardHeader, CardTitle, StatusBadge } from '../../../shared/ui'
import type { OrderDetail } from '../types'

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 text-sm">{children}</dd>
    </div>
  )
}

export function CustomerCard({ order }: { order: OrderDetail }) {
  return (
    <Card>
      <CardHeader><CardTitle>Khách hàng</CardTitle></CardHeader>
      <CardContent>
        <dl className="space-y-3">
          <Field label="Tên"><span className="mr-2 font-semibold">{order.customer.name}</span><StatusBadge status={order.customer.group} showDescription /></Field>
          <Field label="Số điện thoại">{order.customer.phone}</Field>
          <Field label="Địa chỉ">{order.customerAddress}</Field>
        </dl>
      </CardContent>
    </Card>
  )
}

export function StaffCard({ order }: { order: OrderDetail }) {
  return (
    <Card>
      <CardHeader><CardTitle>Bán hàng và giao hàng</CardTitle></CardHeader>
      <CardContent>
        <dl className="space-y-3">
          <Field label="Người bán">{order.seller.fullName}{order.seller.employmentEnded ? <span className="ml-1 text-xs text-muted-foreground">(đã nghỉ)</span> : null}</Field>
          <Field label="Hình thức nhận hàng">{order.fulfillment === 'GIAO_TAN_NOI' ? 'Giao tận nơi' : 'Mua tại cửa hàng'}</Field>
          {order.fulfillment === 'GIAO_TAN_NOI' ? (
            <>
              <Field label="Người giao">{order.shipper?.fullName ?? <span className="text-destructive">Chưa chọn người giao</span>}</Field>
              <Field label="Địa chỉ giao">{order.deliveryAddress ?? '—'}</Field>
            </>
          ) : null}
          {order.note ? <Field label="Ghi chú">{order.note}</Field> : null}
        </dl>
      </CardContent>
    </Card>
  )
}

export function InvoiceCard({ order, onViewProvisional }: { order: OrderDetail; onViewProvisional?: () => void }) {
  const invoice = order.invoice
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    if (!order.invoice) return
    try {
      await navigator.clipboard.writeText(order.invoice.number)
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch {
      setCopied(false)
    }
  }

  return (
    <Card>
      <CardHeader><CardTitle>Hóa đơn</CardTitle></CardHeader>
      <CardContent className="space-y-3 text-sm">
        {order.invoice ? (
          <>
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="font-mono text-sm font-semibold">{order.invoice.number}</p>
                <p className="text-xs text-muted-foreground">Phát hành {formatDateTime(order.invoice.issuedAt)}</p>
              </div>
              <Button variant="outline" size="sm" onClick={copy} aria-label="Sao chép số hóa đơn">
                {copied ? <Check className="h-4 w-4" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
                {copied ? 'Đã chép' : 'Sao chép'}
              </Button>
            </div>
            <p className="rounded-md bg-muted px-3 py-2 text-muted-foreground">
              Hóa đơn đã phát hành không sửa được. Nếu có sai sót, hủy đơn và lập đơn mới.
            </p>
            {invoice ? <Button asChild variant="outline" size="sm" className="w-full"><Link to={invoiceDetailPath(invoice.id)}>Xem và in hóa đơn</Link></Button> : null}
          </>
        ) : order.status === 'NHAP' ? (
          <>
            <p className="text-muted-foreground">Đơn nháp chỉ có hóa đơn TẠM TÍNH. Hóa đơn chính thức và số hóa đơn được cấp khi hoàn thành đơn.</p>
            {onViewProvisional ? <Button variant="outline" size="sm" className="w-full" onClick={onViewProvisional}>Xem hóa đơn tạm tính</Button> : null}
          </>
        ) : (
          <p className="text-muted-foreground">Đơn bị hủy trước khi hoàn thành nên không có hóa đơn.</p>
        )}
      </CardContent>
    </Card>
  )
}
