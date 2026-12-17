import { CircleCheck, FilePlus2, FileText, Printer } from 'lucide-react'
import { useState } from 'react'
import { Badge, Button, Card, CardContent, StatusBadge } from '../../../shared/ui'
import { formatDateTime, formatVnd } from '../../../shared/utils/format'
import { getPaymentStatus } from '../lib/calculator'
import type { SubmittedOrder } from '../types'
import { InvoiceDialog } from './InvoiceDialog'

interface OrderSuccessProps {
  order: SubmittedOrder
  onNewOrder: () => void
}

export function OrderSuccess({ order, onNewOrder }: OrderSuccessProps) {
  const [invoice, setInvoice] = useState<{ open: boolean; print: boolean }>({ open: false, print: false })

  return (
    <Card>
      <CardContent className="flex flex-col items-center gap-5 p-6 text-center sm:p-10">
        <span className="flex h-14 w-14 items-center justify-center rounded-full bg-success-soft text-success">
          <CircleCheck className="h-8 w-8" aria-hidden="true" />
        </span>
        <div className="space-y-1.5">
          <h2 className="text-2xl font-extrabold tracking-tight">Đã hoàn thành đơn {order.orderCode}</h2>
          <div className="flex flex-wrap items-center justify-center gap-2 text-sm text-muted-foreground">
            <StatusBadge status={order.status} />
            <span>Hóa đơn <strong className="text-foreground">{order.invoiceNumber}</strong></span>
            <span>· {formatDateTime(order.completedAt)}</span>
            {order.isDemo ? <Badge variant="warning">Dữ liệu demo</Badge> : null}
          </div>
        </div>

        <dl className="grid w-full max-w-xl grid-cols-2 gap-3 rounded-xl bg-muted/60 p-4 text-left text-sm sm:grid-cols-4">
          <Cell label="Khách phải trả" value={formatVnd(order.grandTotal)} strong />
          <Cell label="Đã thu" value={formatVnd(order.paid)} />
          <Cell label="Còn nợ" value={formatVnd(order.debt)} danger={order.debt > 0} />
          <Cell label="Cọc vỏ (phải hoàn)" value={formatVnd(order.depositTotal)} />
        </dl>
        <StatusBadge status={getPaymentStatus(order.paid, order.grandTotal)} showDescription />

        <div className="flex flex-wrap justify-center gap-2">
          <Button type="button" onClick={() => setInvoice({ open: true, print: false })}>
            <FileText className="h-4 w-4" aria-hidden="true" /> Xem hóa đơn
          </Button>
          <Button type="button" variant="outline" onClick={() => setInvoice({ open: true, print: true })}>
            <Printer className="h-4 w-4" aria-hidden="true" /> In hóa đơn
          </Button>
          <Button type="button" variant="secondary" onClick={onNewOrder}>
            <FilePlus2 className="h-4 w-4" aria-hidden="true" /> Tạo đơn mới
          </Button>
        </div>
      </CardContent>

      <InvoiceDialog
        order={order}
        open={invoice.open}
        autoPrint={invoice.print}
        onOpenChange={(open) => setInvoice((state) => ({ ...state, open, print: open ? state.print : false }))}
      />
    </Card>
  )
}

function Cell({ label, value, strong, danger }: { label: string; value: string; strong?: boolean; danger?: boolean }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className={danger ? 'font-bold text-destructive' : strong ? 'text-base font-extrabold' : 'font-semibold'}>{value}</dd>
    </div>
  )
}
