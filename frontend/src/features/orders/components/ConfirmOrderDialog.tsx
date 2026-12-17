import { CheckCheck, Loader2 } from 'lucide-react'
import {
  Alert, Button, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, StatusBadge,
} from '../../../shared/ui'
import { formatVnd } from '../../../shared/utils/format'
import { getPaymentStatus, projectCustomerAfter, sumQuantityByProduct, type ValidationResult } from '../lib/calculator'
import { DELIVERY_MODE_LABELS } from '../lib/labels'
import type { Customer, DeliveryMode, DraftLine } from '../types'

interface ConfirmOrderDialogProps {
  open: boolean
  customer: Customer
  lines: readonly DraftLine[]
  validation: ValidationResult
  deliveryMode: DeliveryMode
  shipperName: string | null
  paymentMethodLabel: string | null
  approverRole: string | null
  submitting: boolean
  onOpenChange: (open: boolean) => void
  onConfirm: () => void
}

/** Xác nhận hoàn thành đơn: hiển thị rõ tác động lên tồn kho, vỏ, cọc và công nợ trước khi ghi nhận (BR-17). */
export function ConfirmOrderDialog({
  open, customer, lines, validation, deliveryMode, shipperName, paymentMethodLabel, approverRole, submitting, onOpenChange, onConfirm,
}: ConfirmOrderDialogProps) {
  const { preview } = validation
  const projection = projectCustomerAfter(customer, preview)
  const stockOut = [...sumQuantityByProduct(lines)].map(([productId, quantity]) => ({
    product: lines.find((line) => line.product.id === productId)?.product,
    quantity,
  }))

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!submitting) onOpenChange(next) }}>
      <DialogContent className="max-h-[90vh] max-w-xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Xác nhận hoàn thành đơn</DialogTitle>
          <DialogDescription>
            Hoàn thành đơn sẽ trừ tồn kho, ghi nhận vỏ, cọc, công nợ và doanh thu, đồng thời phát hành hóa đơn. Hóa đơn đã phát hành không sửa được; sai sót phải hủy đơn và lập lại.
          </DialogDescription>
        </DialogHeader>

        <div className="mt-4 space-y-4 text-sm">
          <p>
            <span className="text-muted-foreground">Khách: </span>
            <strong>{customer.name}</strong> ({customer.code}) ·{' '}
            <span className="text-muted-foreground">{DELIVERY_MODE_LABELS[deliveryMode]}{shipperName ? ` · người giao ${shipperName}` : ''}</span>
          </p>

          <section aria-label="Tác động lên kho, vỏ, cọc và công nợ" className="rounded-lg bg-muted/60 p-3">
            <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Tác động</p>
            <dl className="space-y-1.5">
            {stockOut.map(({ product, quantity }) => product ? (
              <Impact key={product.id} label={`Kho bình đầy · ${product.name}`} value={`${product.stockFull} → ${product.stockFull - quantity}`} />
            ) : null)}
            {preview.emptiesReceived > 0 ? <Impact label="Kho vỏ rỗng" value={`+${preview.emptiesReceived} vỏ`} /> : null}
            {preview.containerDebtDelta > 0 ? <Impact label="Khách nợ vỏ" value={`${customer.borrowedContainers} → ${projection.borrowedContainersAfter}`} /> : null}
            {preview.depositTotal > 0 ? <Impact label="Cọc vỏ ghi nhận (phải hoàn, không phải doanh thu)" value={`+${formatVnd(preview.depositTotal)}`} /> : null}
            <Impact label="Công nợ khách" value={`${formatVnd(customer.currentDebt)} → ${formatVnd(projection.debtAfter)}`} />
            </dl>
          </section>

          <dl className="space-y-1.5">
            <Impact label="Tiền hàng (doanh thu)" value={formatVnd(preview.goodsTotal)} />
            <Impact label="Cọc vỏ" value={formatVnd(preview.depositTotal)} />
            <Impact label="Khách phải trả" value={formatVnd(preview.grandTotal)} strong />
            <Impact label={`Đã thu${paymentMethodLabel ? ` · ${paymentMethodLabel}` : ''}`} value={formatVnd(preview.paid)} />
            <Impact label="Còn nợ" value={formatVnd(preview.debt)} strong />
          </dl>

          <div className="flex items-center gap-2">
            <StatusBadge status={getPaymentStatus(preview.paid, preview.grandTotal)} showDescription />
            {approverRole ? <span className="text-xs text-warning">Đã duyệt vượt hạn mức bởi {approverRole}</span> : null}
          </div>

          <p className="text-xs text-muted-foreground">Số tiền trên là tạm tính; backend sẽ tính lại và áp giá khi ghi nhận đơn.</p>
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" disabled={submitting} onClick={() => onOpenChange(false)}>Quay lại chỉnh sửa</Button>
          <Button type="button" disabled={submitting} onClick={onConfirm}>
            {submitting ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <CheckCheck className="h-4 w-4" aria-hidden="true" />}
            {submitting ? 'Đang ghi nhận…' : 'Xác nhận hoàn thành'}
          </Button>
        </DialogFooter>
        {submitting ? <Alert variant="info" className="mt-3">Đang gửi đơn, vui lòng không đóng cửa sổ.</Alert> : null}
      </DialogContent>
    </Dialog>
  )
}

function Impact({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className={strong ? 'font-bold tabular-nums' : 'font-semibold tabular-nums'}>{value}</dd>
    </div>
  )
}
