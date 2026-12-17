import { Printer } from 'lucide-react'
import { useEffect } from 'react'
import {
  Badge, Button, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, StatusBadge,
} from '../../../shared/ui'
import { formatDateTime, formatVnd } from '../../../shared/utils/format'
import { getPaymentStatus } from '../lib/calculator'
import { DELIVERY_MODE_LABELS } from '../lib/labels'
import { CONTAINER_SITUATIONS } from '../lib/situations'
import type { SubmittedOrder } from '../types'

interface InvoiceDialogProps {
  order: SubmittedOrder
  open: boolean
  /** Mở hộp thoại in của trình duyệt ngay khi hóa đơn hiện ra (nút "In hóa đơn"). */
  autoPrint: boolean
  onOpenChange: (open: boolean) => void
}

/**
 * Xem trước và in hóa đơn. Vùng `data-print-area` là vùng duy nhất được in (xem base.css).
 * Thông tin cửa hàng/mẫu hóa đơn thật lấy từ Cài đặt (UC-29) khi có API; hiện chỉ hiện tên cửa hàng.
 */
export function InvoiceDialog({ order, open, autoPrint, onOpenChange }: InvoiceDialogProps) {
  useEffect(() => {
    if (!open || !autoPrint) return
    const timer = window.setTimeout(() => window.print(), 250)
    return () => window.clearTimeout(timer)
  }, [open, autoPrint])

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent data-print-area className="max-h-[92vh] max-w-2xl overflow-y-auto">
        <DialogHeader className="no-print">
          <DialogTitle>Hóa đơn {order.invoiceNumber}</DialogTitle>
          <DialogDescription>Bản xem trước. Hóa đơn đã phát hành không sửa được.</DialogDescription>
        </DialogHeader>

        <article aria-label={`Hóa đơn ${order.invoiceNumber}`} className="mt-4 space-y-4 text-sm">
          <header className="space-y-1 text-center">
            <p className="text-lg font-extrabold uppercase tracking-wide">Gas Gia Huy</p>
            <p className="font-bold uppercase">Hóa đơn bán hàng</p>
            {order.isDemo ? <p className="font-semibold text-destructive">BẢN DEMO — KHÔNG CÓ GIÁ TRỊ</p> : null}
          </header>

          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
            <dt className="text-muted-foreground">Số hóa đơn</dt><dd className="font-semibold">{order.invoiceNumber}</dd>
            <dt className="text-muted-foreground">Mã đơn</dt><dd>{order.orderCode}</dd>
            <dt className="text-muted-foreground">Ngày</dt><dd>{formatDateTime(order.completedAt)}</dd>
            <dt className="text-muted-foreground">Khách hàng</dt><dd>{order.customer.name} ({order.customer.code}) · {order.customer.phone}</dd>
            <dt className="text-muted-foreground">Người bán</dt><dd>{order.sellerName}</dd>
            <dt className="text-muted-foreground">Giao nhận</dt>
            <dd>{DELIVERY_MODE_LABELS[order.deliveryMode]}{order.shipperName ? ` · ${order.shipperName}` : ''}</dd>
          </dl>

          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-y text-xs uppercase text-muted-foreground">
                <th scope="col" className="py-2 pr-2 font-semibold">Sản phẩm</th>
                <th scope="col" className="px-2 py-2 text-right font-semibold">SL</th>
                <th scope="col" className="px-2 py-2 text-right font-semibold">Đơn giá</th>
                <th scope="col" className="py-2 pl-2 text-right font-semibold">Thành tiền</th>
              </tr>
            </thead>
            <tbody>
              {order.lines.map((line, index) => (
                <tr key={`${line.productCode}-${index}`} className="border-b align-top">
                  <td className="py-2 pr-2">
                    <span className="block font-medium">{line.productName}</span>
                    <span className="block text-xs text-muted-foreground">
                      {line.priceSource === 'NEGOTIATED' ? 'Giá thỏa thuận' : 'Giá mặc định'}
                      {line.situation ? ` · ${CONTAINER_SITUATIONS[line.situation].code} ${CONTAINER_SITUATIONS[line.situation].shortLabel}` : ''}
                      {line.deposit > 0 ? ` · cọc vỏ ${formatVnd(line.deposit)}` : ''}
                    </span>
                  </td>
                  <td className="px-2 py-2 text-right tabular-nums">{line.quantity}</td>
                  <td className="px-2 py-2 text-right tabular-nums">{formatVnd(line.unitPrice)}</td>
                  <td className="py-2 pl-2 text-right font-semibold tabular-nums">{formatVnd(line.goodsTotal)}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <dl className="ml-auto max-w-xs space-y-1">
            <Line label="Tiền hàng" value={formatVnd(order.goodsTotal)} />
            <Line label="Cọc vỏ (hoàn lại khi trả vỏ)" value={formatVnd(order.depositTotal)} />
            <Line label="Tổng thanh toán" value={formatVnd(order.grandTotal)} strong />
            <Line label={`Đã thu${order.paymentMethodLabel ? ` (${order.paymentMethodLabel})` : ''}`} value={formatVnd(order.paid)} />
            <Line label="Còn nợ" value={formatVnd(order.debt)} strong />
          </dl>

          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={getPaymentStatus(order.paid, order.grandTotal)} showDescription />
            {order.emptiesReceived > 0 ? <Badge variant="secondary">Nhận {order.emptiesReceived} vỏ rỗng</Badge> : null}
            {order.containerDebtDelta > 0 ? <Badge variant="warning">Khách mượn {order.containerDebtDelta} vỏ</Badge> : null}
          </div>
          <p className="text-center text-xs text-muted-foreground">Cảm ơn quý khách.</p>
        </article>

        <DialogFooter className="no-print">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Đóng</Button>
          <Button type="button" onClick={() => window.print()}>
            <Printer className="h-4 w-4" aria-hidden="true" /> In hóa đơn
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function Line({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className={strong ? 'font-bold tabular-nums' : 'tabular-nums'}>{value}</dd>
    </div>
  )
}
