import { Loader2 } from 'lucide-react'
import { useState } from 'react'
import { ApiError } from '../../../shared/api/ApiError'
import { getErrorMessage } from '../../../shared/api/errors'
import { FormField } from '../../../shared/components/FormField'
import { MoneyInput } from '../../../shared/components/MoneyInput'
import { formatVnd } from '../../../shared/utils/format'
import { Button, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, Input } from '../../../shared/ui'
import { orderRecordsService } from '../services/orderRecordsService'
import type { OrderDetail, OrderSummary, OrderViewer } from '../types'

interface ConfirmPaymentDialogProps {
  order: OrderSummary
  viewer: OrderViewer
  onClose: () => void
  onConfirmed: (order: OrderDetail) => void
}

/** Xác nhận tiền: nhập số tiền người giao mang về. Phần thiếu tự thành công nợ. Chỉ tiền mặt. Mount mới cho mỗi lần mở. */
export function ConfirmPaymentDialog({ order, viewer, onClose, onConfirmed }: ConfirmPaymentDialogProps) {
  const [amount, setAmount] = useState<number | null>(0)
  const [note, setNote] = useState('')
  const [fieldError, setFieldError] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const total = order.totalAmount
  const entered = amount ?? 0
  const remaining = Math.max(0, total - entered)
  const debtPolicy = order.customer.group === 'QUAN' ? 'Khách quán thu nợ theo từng đơn.' : 'Khách lẻ thu nợ gộp theo kỳ.'

  const submit = async (value: number) => {
    if (value > total) return setFieldError(`Không được vượt ${formatVnd(total)}.`)
    setSubmitting(true)
    setError(null)
    setFieldError(null)
    try {
      onConfirmed(await orderRecordsService.confirmPayment(order.id, { amount: value, note: note.trim() || undefined }, viewer))
    } catch (caught) {
      const amountError = caught instanceof ApiError ? caught.fieldErrors.amount : undefined
      if (amountError) setFieldError(amountError)
      else setError(getErrorMessage(caught, 'Không xác nhận được tiền.'))
      setSubmitting(false)
    }
  }

  const confirmLabel = entered === 0 ? 'Xác nhận chưa thu (khách nợ toàn bộ)' : entered >= total ? `Xác nhận thu ${formatVnd(entered)}` : `Xác nhận thu ${formatVnd(entered)}, còn nợ ${formatVnd(remaining)}`

  return (
    <Dialog open onOpenChange={(open) => (!open && !submitting ? onClose() : undefined)}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Xác nhận tiền · {order.code}</DialogTitle>
          <DialogDescription>{order.customer.name}. Nhập số tiền mặt người giao hàng mang về.</DialogDescription>
        </DialogHeader>

        <div className="mt-4 space-y-4">
          <dl className="grid grid-cols-2 gap-3 rounded-lg border bg-muted/50 p-3 text-sm">
            <div><dt className="text-muted-foreground">Tổng phải thu</dt><dd className="mt-0.5 text-lg font-bold tabular-nums">{formatVnd(total)}</dd></div>
            <div><dt className="text-muted-foreground">Còn lại sau khi nhập</dt><dd className={remaining > 0 ? 'mt-0.5 text-lg font-bold tabular-nums text-status-credit' : 'mt-0.5 text-lg font-bold tabular-nums'}>{formatVnd(remaining)}</dd></div>
          </dl>

          <Button type="button" className="w-full" disabled={submitting} onClick={() => submit(total)}>
            {submitting ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
            Đã thu đủ {formatVnd(total)}
          </Button>

          <p className="text-center text-xs text-muted-foreground">hoặc khách đưa trước một phần / chưa đưa (nhập 0)</p>

          <FormField id="payment-amount" label="Số tiền đã thu" error={fieldError ?? undefined} helper={`${debtPolicy} Phần còn thiếu thành công nợ.`}>
            {(control) => (
              <MoneyInput {...control} value={amount} onChange={(value) => { setAmount(value); setFieldError(null) }} disabled={submitting} />
            )}
          </FormField>
          <FormField id="payment-note" label="Ghi chú" helper="Không bắt buộc.">
            {(control) => <Input {...control} maxLength={200} value={note} onChange={(event) => setNote(event.target.value)} disabled={submitting} />}
          </FormField>
          {error ? <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">{error}</p> : null}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={submitting}>Quay lại</Button>
          <Button variant="secondary" onClick={() => submit(entered)} disabled={submitting}>{confirmLabel}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}