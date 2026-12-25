import { CheckCheck, Loader2 } from 'lucide-react'
import { Button, Card, CardContent, CardHeader, CardTitle } from '../../../shared/ui'
import { formatVnd } from '../../../shared/utils/format'
import type { OrderPreview } from '../types'

interface OrderSummaryPanelProps {
  preview: OrderPreview
  submitting: boolean
  onSubmit: () => void
  submitLabel: string
}

/**
 * Tổng tiền dự kiến của đơn nháp: tiền hàng + tiền vỏ kèm theo (nếu có). Không có thanh toán, hạn mức nợ hay tình huống vỏ ở bước này:
 * thu tiền và xác nhận vỏ do quản lý làm ở Danh sách đơn sau khi người giao báo lại.
 */
export function OrderSummaryPanel({ preview, submitting, onSubmit, submitLabel }: OrderSummaryPanelProps) {
  return (
    <Card className="xl:sticky xl:top-20">
      <CardHeader className="pb-3">
        <CardTitle>Tổng tiền dự kiến</CardTitle>
      </CardHeader>
      <CardContent className="space-y-5">
        <dl className="space-y-2 text-sm" aria-label="Tổng tiền">
          <Row label="Tiền hàng" value={formatVnd(preview.goodsTotal)} />
          <Row label="Tiền vỏ (nếu có)" value={formatVnd(preview.shellChargeTotal)} />
          <div className="flex items-baseline justify-between gap-3 border-t pt-2">
            <dt className="font-semibold">Tạm tính</dt>
            <dd className="text-2xl font-extrabold tabular-nums" aria-live="polite">{formatVnd(preview.grandTotal)}</dd>
          </div>
        </dl>
        <Button type="button" size="lg" className="w-full" disabled={submitting} onClick={onSubmit}>
          {submitting ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : <CheckCheck className="h-5 w-5" aria-hidden="true" />}
          {submitLabel}
        </Button>
      </CardContent>
    </Card>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-right tabular-nums">{value}</dd>
    </div>
  )
}
