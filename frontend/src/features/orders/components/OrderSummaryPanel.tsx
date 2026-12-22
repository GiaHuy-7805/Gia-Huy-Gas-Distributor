import { CheckCheck, Loader2 } from 'lucide-react'
import { useId } from 'react'
import { Alert, Button, Card, CardContent, CardHeader, CardTitle } from '../../../shared/ui'
import { formatVnd } from '../../../shared/utils/format'
import type { ValidationResult } from '../lib/calculator'

interface OrderSummaryPanelProps {
  validation: ValidationResult
  submitting: boolean
  onSubmit: () => void
  submitLabel: string
}

/**
 * Tổng tiền dự kiến của đơn nháp: tiền hàng + tiền vỏ cộng sẵn. Không có thanh toán, hạn mức nợ hay tình huống vỏ ở bước này:
 * thu tiền và xác nhận vỏ do quản lý làm ở Danh sách đơn sau khi người giao báo lại.
 */
export function OrderSummaryPanel({ validation, submitting, onSubmit, submitLabel }: OrderSummaryPanelProps) {
  const issuesId = useId()
  const { preview, issues, canSubmit } = validation
  return (
    <Card className="xl:sticky xl:top-20">
      <CardHeader className="pb-3">
        <CardTitle>Tổng tiền dự kiến</CardTitle>
        <p className="text-xs text-muted-foreground">Tạm tính để thao tác nhanh. Backend là nơi tính tiền cuối cùng (BR-21).</p>
      </CardHeader>
      <CardContent className="space-y-5">
        <dl className="space-y-2 text-sm" aria-label="Tổng tiền">
          <Row label="Tiền hàng" value={formatVnd(preview.goodsTotal)} />
          <Row label="Tiền vỏ (nếu có)" hint="Chỉ thu khi khách thực sự mua thêm bình kèm vỏ" value={formatVnd(preview.shellChargeTotal)} />
          <div className="flex items-baseline justify-between gap-3 border-t pt-2">
            <dt className="font-semibold">Tạm tính</dt>
            <dd className="text-2xl font-extrabold tabular-nums" aria-live="polite">{formatVnd(preview.grandTotal)}</dd>
          </div>
        </dl>
        <Alert variant="info" title="Đơn mới là đơn nháp">
          Chưa thu tiền, chưa ghi công nợ, chưa phát hành hóa đơn chính thức. Bấm Xác nhận ở trang Đơn hàng sau khi người giao báo lại.
        </Alert>
        {!canSubmit && issues.length > 0 ? (
          <Alert variant="warning" title="Cần xử lý trước khi tạo đơn" id={issuesId}>
            <ul className="list-disc space-y-0.5 pl-4">
              {issues.map((issue, index) => <li key={`${issue.code}-${issue.lineKey ?? index}`}>{issue.message}</li>)}
            </ul>
          </Alert>
        ) : null}
        <Button type="button" size="lg" className="w-full" disabled={!canSubmit || submitting} aria-describedby={!canSubmit && issues.length > 0 ? issuesId : undefined} onClick={onSubmit}>
          {submitting ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : <CheckCheck className="h-5 w-5" aria-hidden="true" />}
          {submitLabel}
        </Button>
      </CardContent>
    </Card>
  )
}

function Row({ label, hint, value }: { label: string; hint?: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="text-muted-foreground">
        {label}
        {hint ? <span className="block text-xs">{hint}</span> : null}
      </dt>
      <dd className="text-right tabular-nums">{value}</dd>
    </div>
  )
}
