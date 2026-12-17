import { CheckCheck, Loader2 } from 'lucide-react'
import { useId } from 'react'
import { MoneyInput } from '../../../shared/components/MoneyInput'
import {
  Alert, Button, Card, CardContent, CardHeader, CardTitle, cn, Label, Select, SelectContent, SelectItem,
  SelectTrigger, SelectValue, StatusBadge,
} from '../../../shared/ui'
import { formatDate, formatVnd } from '../../../shared/utils/format'
import { getPaymentStatus, projectCustomerAfter, type ValidationResult } from '../lib/calculator'
import type { Customer, OrderConfig, PaymentInput } from '../types'
import { CreditPanel } from './CreditPanel'

interface OrderSummaryPanelProps {
  customer: Customer | null
  config: OrderConfig
  validation: ValidationResult
  payment: PaymentInput
  paymentMethodCode: string | null
  canApproveCredit: boolean
  submitting: boolean
  onPayment: (payment: PaymentInput) => void
  onPaymentMethod: (code: string) => void
  onRequestApproval: () => void
  onRevokeApproval: () => void
  onSubmit: () => void
}

const DAY_MS = 86_400_000

export function OrderSummaryPanel({
  customer, config, validation, payment, paymentMethodCode, canApproveCredit, submitting,
  onPayment, onPaymentMethod, onRequestApproval, onRevokeApproval, onSubmit,
}: OrderSummaryPanelProps) {
  const methodId = useId()
  const amountId = useId()
  const issuesId = useId()
  const { preview, credit, creditApproved, issues, canSubmit } = validation
  const hasLines = preview.lines.length > 0
  const overpaid = preview.paid > preview.grandTotal
  const projection = customer && hasLines ? projectCustomerAfter(customer, preview) : null

  const dueText =
    customer && preview.debt > 0
      ? customer.group === 'QUAN'
        ? customer.paymentTermDays
          ? `Hạn thanh toán đơn: ${formatDate(new Date(Date.now() + customer.paymentTermDays * DAY_MS))} (${customer.paymentTermDays} ngày)`
          : 'Thu nợ theo từng đơn'
        : `Gộp vào kỳ thu nợ${customer.debtPeriodDays ? ` ${customer.debtPeriodDays} ngày` : ''} của khách lẻ`
      : null

  return (
    <Card className="xl:sticky xl:top-20">
      <CardHeader className="pb-3">
        <CardTitle>Tóm tắt &amp; thanh toán</CardTitle>
        <p className="text-xs text-muted-foreground">Tạm tính để thao tác nhanh. Backend là nơi tính tiền cuối cùng (BR-21).</p>
      </CardHeader>
      <CardContent className="space-y-5">
        <dl className="space-y-2 text-sm" aria-label="Tổng tiền">
          <Row label="Tiền hàng" hint="Doanh thu" value={formatVnd(preview.goodsTotal)} />
          <Row label="Cọc vỏ" hint="Khoản phải hoàn, không phải doanh thu" value={formatVnd(preview.depositTotal)} accent={preview.depositTotal > 0 ? 'success' : undefined} />
          <div className="flex items-baseline justify-between gap-3 border-t pt-2">
            <dt className="font-semibold">Khách phải trả</dt>
            <dd className="text-2xl font-extrabold tabular-nums" aria-live="polite">{formatVnd(preview.grandTotal)}</dd>
          </div>
          <Row label="Đã thu" value={formatVnd(preview.paid)} />
          <Row label="Còn nợ" value={formatVnd(preview.debt)} accent={preview.debt > 0 ? 'destructive' : undefined} strong />
          {dueText ? <p className="text-xs text-muted-foreground">{dueText}</p> : null}
        </dl>

        {preview.emptiesReceived > 0 || preview.containerDebtDelta > 0 ? (
          <dl className="space-y-1.5 rounded-lg bg-muted/60 p-3 text-sm" aria-label="Tác động vỏ">
            {preview.emptiesReceived > 0 ? <Row label="Vỏ rỗng nhận vào kho" value={`+${preview.emptiesReceived}`} /> : null}
            {preview.containerDebtDelta > 0 ? <Row label="Khách nợ vỏ thêm" value={`+${preview.containerDebtDelta}`} accent="warning" /> : null}
          </dl>
        ) : null}

        <section aria-labelledby={`${methodId}-title`} className="space-y-3 border-t pt-4">
          <div className="flex items-center justify-between gap-2">
            <h4 id={`${methodId}-title`} className="text-sm font-bold">Thanh toán</h4>
            {hasLines ? <StatusBadge status={getPaymentStatus(preview.paid, preview.grandTotal)} /> : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor={methodId}>Hình thức</Label>
            <Select value={paymentMethodCode ?? ''} onValueChange={onPaymentMethod}>
              <SelectTrigger id={methodId}><SelectValue placeholder="Chọn hình thức" /></SelectTrigger>
              <SelectContent>
                {config.paymentMethods.map((method) => (
                  <SelectItem key={method.code} value={method.code}>{method.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor={amountId}>Số tiền thu ngay</Label>
            <MoneyInput
              id={amountId}
              value={preview.paid}
              disabled={!hasLines}
              invalid={overpaid}
              onChange={(amount) => onPayment({ mode: 'CUSTOM', amount: amount ?? 0 })}
            />
            {overpaid ? <p role="alert" className="text-sm font-medium text-destructive">Không thu quá tổng phải trả.</p> : null}
          </div>

          <div className="flex flex-wrap gap-2">
            <Button type="button" size="sm" variant={payment.mode === 'FULL' ? 'default' : 'outline'} disabled={!hasLines} onClick={() => onPayment({ mode: 'FULL' })}>
              Thu đủ
            </Button>
            <Button type="button" size="sm" variant="outline" disabled={!hasLines} onClick={() => onPayment({ mode: 'CUSTOM', amount: 0 })}>
              Ghi nợ toàn bộ
            </Button>
          </div>
        </section>

        <CreditPanel
          credit={credit}
          approved={creditApproved}
          canApprove={canApproveCredit}
          onRequestApproval={onRequestApproval}
          onRevokeApproval={onRevokeApproval}
          onPayAtLeast={(amount) => onPayment({ mode: 'CUSTOM', amount })}
          onPayFull={() => onPayment({ mode: 'FULL' })}
        />

        {projection && customer ? (
          <dl className="space-y-1.5 rounded-lg border border-dashed p-3 text-sm" aria-label="Khách sau đơn này">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Khách sau đơn này</p>
            <Row label="Công nợ" value={`${formatVnd(customer.currentDebt)} → ${formatVnd(projection.debtAfter)}`} />
            <Row label="Vỏ đang mượn" value={`${customer.borrowedContainers} → ${projection.borrowedContainersAfter}`} />
            <Row label="Cọc vỏ đang giữ" value={`${formatVnd(customer.depositHeld)} → ${formatVnd(projection.depositHeldAfter)}`} />
          </dl>
        ) : null}

        {!canSubmit && issues.length > 0 ? (
          <Alert variant="warning" title="Cần xử lý trước khi hoàn thành" id={issuesId}>
            <ul className="list-disc space-y-0.5 pl-4">
              {issues.map((issue, index) => (
                <li key={`${issue.code}-${issue.lineKey ?? index}`}>{issue.message}</li>
              ))}
            </ul>
          </Alert>
        ) : null}

        <Button
          type="button"
          size="lg"
          className={cn('w-full')}
          disabled={!canSubmit || submitting}
          aria-describedby={!canSubmit && issues.length > 0 ? issuesId : undefined}
          onClick={onSubmit}
        >
          {submitting ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : <CheckCheck className="h-5 w-5" aria-hidden="true" />}
          Hoàn thành đơn
        </Button>
      </CardContent>
    </Card>
  )
}

function Row({ label, hint, value, accent, strong }: { label: string; hint?: string; value: string; accent?: 'success' | 'warning' | 'destructive'; strong?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="text-muted-foreground">
        {label}
        {hint ? <span className="block text-xs">{hint}</span> : null}
      </dt>
      <dd className={cn('text-right tabular-nums', strong && 'font-bold', accent === 'success' && 'font-semibold text-success', accent === 'warning' && 'font-semibold text-warning', accent === 'destructive' && 'font-bold text-destructive')}>
        {value}
      </dd>
    </div>
  )
}
