import { Loader2, Wallet } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { getErrorMessage, getFieldErrors } from '../../../shared/api/errors'
import type { FieldErrors } from '../../../shared/api/types'
import { FormField } from '../../../shared/components/FormField'
import { MoneyInput } from '../../../shared/components/MoneyInput'
import { ErrorState, LoadingBlock } from '../../../shared/components/StateBlocks'
import { useAsyncResource } from '../../../shared/hooks/useAsyncResource'
import { useToast } from '../../../shared/hooks/useToast'
import { Button, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, Input, Select, SelectContent, SelectItem, SelectTrigger, SelectValue, Textarea } from '../../../shared/ui'
import { todayIsoDate } from '../../../shared/utils/date'
import { formatDate, formatVnd } from '../../../shared/utils/format'
import { validatePayment, type PaymentFormValues } from '../paymentValidation'
import { debtService } from '../services/debtService'
import type { ReceivableDetail, ReceivableSummary } from '../types'

interface RecordPaymentDialogProps {
  receivable: ReceivableSummary
  /** Chỉ phục vụ mock (người ghi nhận khoản thu); backend thật lấy từ token. */
  actorId?: string
  onClose: () => void
  onPaid: (updated: ReceivableDetail) => void
}

/** Khóa chống trùng cho một ý định thu; chỉ gọi qua trình khởi tạo `useState` (một lần mỗi lần mở hộp thoại), không gọi trong lúc render. */
function newPaymentKey(): string {
  return `thu-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

/** UC-12, UC-16, UC-17: ghi nhận thanh toán gắn với một kỳ/đơn cụ thể; được thu một phần, không thu quá số còn nợ (BR-13). */
export function RecordPaymentDialog({ receivable, actorId, onClose, onPaid }: RecordPaymentDialogProps) {
  const notify = useToast()
  // Một khóa cho mỗi lần mở hộp thoại: bấm đúp hay thử lại sau lỗi mạng gửi cùng khóa nên không bao giờ ghi trùng khoản thu.
  const [idempotencyKey] = useState(newPaymentKey)
  const loadMethods = useCallback(() => debtService.listPaymentMethods(), [])
  const methods = useAsyncResource(loadMethods)
  const today = todayIsoDate()
  const [values, setValues] = useState<PaymentFormValues>({ amount: null, methodCode: '', paidAt: today, note: '' })
  const [errors, setErrors] = useState<FieldErrors>({})
  const [saving, setSaving] = useState(false)

  const firstMethod = methods.data?.[0]?.code
  useEffect(() => {
    if (firstMethod) setValues((current) => (current.methodCode === '' ? { ...current, methodCode: firstMethod } : current))
  }, [firstMethod])

  const patch = (changes: Partial<PaymentFormValues>) => setValues((current) => ({ ...current, ...changes }))
  const afterRemaining = values.amount !== null && values.amount > 0 && values.amount <= receivable.remaining ? receivable.remaining - values.amount : null

  const submit = async () => {
    const { errors: nextErrors, input } = validatePayment(values, { remaining: receivable.remaining, today, earliestOrderDate: receivable.earliestOrderDate })
    setErrors(nextErrors)
    if (!input || saving) return
    setSaving(true)
    try {
      const updated = await debtService.recordPayment(receivable.id, { ...input, idempotencyKey }, actorId)
      notify({
        title: updated.remaining === 0 ? 'Đã tất toán khoản nợ' : 'Đã ghi nhận thanh toán',
        description: `${formatVnd(input.amount)} · ${receivable.customerName} · ${receivable.label}. Còn lại ${formatVnd(updated.remaining)}.`,
        variant: 'success',
      })
      onPaid(updated)
      onClose()
    } catch (error) {
      setErrors(getFieldErrors(error))
      notify({ title: 'Không ghi nhận được thanh toán', description: getErrorMessage(error), variant: 'error' })
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open onOpenChange={(open) => (!open && !saving ? onClose() : undefined)}>
      <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Ghi nhận thanh toán</DialogTitle>
          <DialogDescription>
            Khoản thu được gắn với đúng {receivable.kind === 'PERIOD' ? 'kỳ thu nợ' : 'đơn'} bên dưới (BR-13).
            {receivable.kind === 'PERIOD' ? ' Số tiền thu được phân bổ vào các đơn trong kỳ, đơn nợ phát sinh sớm nhất trước.' : ''}
          </DialogDescription>
        </DialogHeader>

        <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 rounded-lg border bg-muted/40 p-3 text-sm">
          <dt className="text-muted-foreground">Khách</dt>
          <dd className="font-semibold">{receivable.customerName} <span className="font-mono text-xs font-normal">({receivable.customerCode})</span></dd>
          <dt className="text-muted-foreground">{receivable.kind === 'PERIOD' ? 'Kỳ' : 'Đơn'}</dt>
          <dd>{receivable.label}{receivable.kind === 'PERIOD' ? ` · ${receivable.orderCount} đơn gộp` : ''}</dd>
          <dt className="text-muted-foreground">Hạn</dt>
          <dd>{formatDate(receivable.dueDate)}</dd>
          <dt className="text-muted-foreground">Còn nợ</dt>
          <dd className="font-bold tabular-nums">{formatVnd(receivable.remaining)}</dd>
        </dl>

        {methods.status === 'error' && !methods.data ? (
          <ErrorState error={methods.error} onRetry={methods.reload} />
        ) : !methods.data ? (
          <LoadingBlock label="Đang tải hình thức thanh toán…" />
        ) : (
          <div className="mt-4 space-y-4">
            <FormField
              id="pay-amount"
              label="Số tiền thu"
              required
              error={errors.amount}
              hint={
                afterRemaining === null
                  ? 'Được thu một phần; không thu quá số còn nợ.'
                  : afterRemaining === 0
                    ? 'Khoản nợ sẽ được tất toán.'
                    : `Thu một phần: còn lại ${formatVnd(afterRemaining)} (số cuối do hệ thống tính).`
              }
            >
              {(a11y) => (
                <div className="flex gap-2">
                  <div className="min-w-0 flex-1">
                    <MoneyInput {...a11y} value={values.amount} onChange={(amount) => patch({ amount })} disabled={saving} />
                  </div>
                  <Button type="button" variant="outline" disabled={saving} onClick={() => patch({ amount: receivable.remaining })}>Thu đủ</Button>
                </div>
              )}
            </FormField>

            <div className="grid gap-4 sm:grid-cols-2">
              <FormField id="pay-method" label="Hình thức thanh toán" required error={errors.methodCode}>
                {(a11y) => (
                  <Select value={values.methodCode || undefined} onValueChange={(methodCode) => patch({ methodCode })} disabled={saving}>
                    <SelectTrigger {...a11y}><SelectValue placeholder="Chọn hình thức" /></SelectTrigger>
                    <SelectContent>
                      {methods.data?.map((method) => <SelectItem key={method.code} value={method.code}>{method.name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                )}
              </FormField>
              <FormField id="pay-date" label="Ngày thu" required error={errors.paidAt}>
                {(a11y) => <Input {...a11y} type="date" value={values.paidAt} min={receivable.earliestOrderDate} max={today} onChange={(event) => patch({ paidAt: event.target.value })} disabled={saving} />}
              </FormField>
            </div>

            <FormField id="pay-note" label="Ghi chú" error={errors.note}>
              {(a11y) => <Textarea {...a11y} rows={2} value={values.note} maxLength={500} onChange={(event) => patch({ note: event.target.value })} disabled={saving} placeholder="Ví dụ: thu khi giao lần sau" />}
            </FormField>

            <p className="text-xs text-muted-foreground">Thanh toán đã ghi nhận chưa có chức năng sửa hoặc xóa trong ứng dụng (tài liệu chưa quy định); hãy kiểm tra số tiền trước khi lưu.</p>
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={saving}>Hủy bỏ</Button>
          <Button onClick={submit} disabled={saving || !methods.data}>
            {saving ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Wallet className="h-4 w-4" aria-hidden="true" />}
            Ghi nhận thanh toán
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
