import { FilePlus2, FileText, ListOrdered, Printer } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { orderDetailPath, ROUTE_PATHS } from '../../../shared/config/paths'
import { Badge, Button, Card, CardContent, StatusBadge } from '../../../shared/ui'
import { formatDateTime, formatVnd } from '../../../shared/utils/format'
import type { OrderDetail, OrderViewer } from '../types'
import { InvoiceDialog } from './InvoiceDialog'

interface OrderSuccessProps {
  order: OrderDetail
  viewer: OrderViewer
  onNewOrder: () => void
}

/** Sau khi lưu ĐƠN NHÁP: link tới đơn và hóa đơn tạm tính. Không ghi "đã hoàn thành". */
export function OrderSuccess({ order, viewer, onNewOrder }: OrderSuccessProps) {
  const [invoice, setInvoice] = useState<{ open: boolean; print: boolean }>({ open: false, print: false })
  return (
    <Card>
      <CardContent className="flex flex-col items-center gap-5 p-6 text-center sm:p-10">
        <span className="flex h-14 w-14 items-center justify-center rounded-full bg-info-soft text-info"><FileText className="h-8 w-8" aria-hidden="true" /></span>
        <div className="space-y-1.5">
          <h2 className="text-2xl font-extrabold tracking-tight">Đã tạo đơn nháp {order.code}</h2>
          <div className="flex flex-wrap items-center justify-center gap-2 text-sm text-muted-foreground">
            <StatusBadge status={order.status} />
            <Badge variant="warning">Hóa đơn TẠM TÍNH</Badge>
            <span>{formatDateTime(order.createdAt)}</span>
            <Badge variant="warning">Dữ liệu demo</Badge>
          </div>
        </div>
        <dl className="grid w-full max-w-xl grid-cols-3 gap-3 rounded-xl bg-muted/60 p-4 text-left text-sm">
          <Cell label="Tiền hàng" value={formatVnd(order.goodsAmount)} />
          <Cell label="Tiền vỏ (nếu có)" value={formatVnd(order.shellChargeAmount)} />
          <Cell label="Tạm tính" value={formatVnd(order.totalAmount)} strong />
        </dl>
        <p className="max-w-xl text-sm text-muted-foreground">
          Chưa thu tiền, chưa ghi công nợ, chưa có hóa đơn chính thức. Gán người giao, xác nhận vỏ và tiền ở Danh sách đơn.
        </p>
        <div className="flex flex-wrap justify-center gap-2">
          <Button asChild><Link to={orderDetailPath(order.id)}>Xem đơn {order.code}</Link></Button>
          <Button type="button" variant="outline" onClick={() => setInvoice({ open: true, print: false })}><FileText className="h-4 w-4" aria-hidden="true" /> Xem hóa đơn tạm tính</Button>
          <Button type="button" variant="outline" onClick={() => setInvoice({ open: true, print: true })}><Printer className="h-4 w-4" aria-hidden="true" /> In tạm tính</Button>
          <Button asChild variant="outline"><Link to={ROUTE_PATHS.orders}><ListOrdered className="h-4 w-4" aria-hidden="true" /> Danh sách đơn</Link></Button>
          <Button type="button" variant="secondary" onClick={onNewOrder}><FilePlus2 className="h-4 w-4" aria-hidden="true" /> Tạo đơn mới</Button>
        </div>
      </CardContent>
      <InvoiceDialog
        orderId={order.id}
        viewer={viewer}
        open={invoice.open}
        autoPrint={invoice.print}
        onOpenChange={(open) => setInvoice((state) => ({ ...state, open, print: open ? state.print : false }))}
      />
    </Card>
  )
}

function Cell({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className={strong ? 'text-base font-extrabold' : 'font-semibold'}>{value}</dd>
    </div>
  )
}
