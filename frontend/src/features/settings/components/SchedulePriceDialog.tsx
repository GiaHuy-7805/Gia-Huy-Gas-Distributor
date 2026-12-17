import { ArrowRight, Loader2 } from 'lucide-react'
import { useState } from 'react'
import { getErrorMessage, getFieldErrors } from '../../../shared/api/errors'
import type { FieldErrors } from '../../../shared/api/types'
import { FormField } from '../../../shared/components/FormField'
import { InlineNotice } from '../../../shared/components/InlineNotice'
import { NumberInput } from '../../../shared/components/NumberInput'
import { Button, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, Input, Textarea } from '../../../shared/ui'
import { formatDate, formatVnd, todayIsoDate } from '../../../shared/utils/format'
import { settingsService } from '../services/settingsService'
import type { ProductPriceRow } from '../types'
import { describePriceChange, hasErrors, validateSchedulePrice } from '../utils'

interface SchedulePriceDialogProps {
  row: ProductPriceRow
  onClose: () => void
  onSaved: (row: ProductPriceRow) => void
}

/** Đặt giá mới kèm ngày áp dụng (BR-25). Giá cũ được giữ trong lịch sử, không bị ghi đè. Mount mới cho mỗi sản phẩm. */
export function SchedulePriceDialog({ row, onClose, onSaved }: SchedulePriceDialogProps) {
  const today = todayIsoDate()
  const [price, setPrice] = useState<number | null>(null)
  const [effectiveFrom, setEffectiveFrom] = useState(today)
  const [note, setNote] = useState('')
  const [errors, setErrors] = useState<FieldErrors>({})
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const submit = async () => {
    const found = validateSchedulePrice({ price, effectiveFrom }, today)
    setErrors(found)
    setSubmitError(null)
    if (hasErrors(found) || price === null) return
    setSaving(true)
    try {
      onSaved(await settingsService.schedulePrice(row.productId, { price, effectiveFrom, note }))
    } catch (error) {
      setErrors(getFieldErrors(error))
      setSubmitError(`Chưa lưu được. ${getErrorMessage(error)}`)
    } finally {
      setSaving(false)
    }
  }

  const startsToday = effectiveFrom === today

  return (
    <Dialog open onOpenChange={(open) => (!open && !saving ? onClose() : undefined)}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>Đặt giá mới · {row.productName}</DialogTitle>
          <DialogDescription>
            Giá mới có hiệu lực từ ngày bạn chọn. Giá cũ vẫn được giữ trong lịch sử, không bị ghi đè (BR-25).
          </DialogDescription>
        </DialogHeader>

        <div className="mt-4 space-y-4">
          <p className="rounded-md bg-muted px-3 py-2 text-sm">
            Giá hiện tại: <strong>{formatVnd(row.currentPrice)}</strong> (từ {formatDate(row.currentEffectiveFrom)})
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField id="price-new" label="Giá mới" required error={errors.price}>
              {(control) => <NumberInput {...control} value={price} onChange={setPrice} suffix="đ" />}
            </FormField>
            <FormField id="price-from" label="Áp dụng từ ngày" required error={errors.effectiveFrom}>
              {(control) => <Input {...control} type="date" min={today} value={effectiveFrom} onChange={(event) => setEffectiveFrom(event.target.value)} />}
            </FormField>
          </div>
          <FormField id="price-note" label="Ghi chú" helper="Không bắt buộc. Ví dụ lý do đổi giá.">
            {(control) => <Textarea {...control} rows={2} maxLength={200} value={note} onChange={(event) => setNote(event.target.value)} />}
          </FormField>

          {price !== null && price > 0 ? (
            <div className="rounded-md border bg-info-soft p-3 text-sm text-info" role="status">
              <p className="flex flex-wrap items-center gap-1.5 font-semibold">
                {formatVnd(row.currentPrice)} <ArrowRight className="h-4 w-4" aria-hidden="true" /> {formatVnd(price)}
                <span className="font-normal">· {describePriceChange(row.currentPrice, price)}</span>
              </p>
              <p className="mt-1 text-foreground/80">
                {startsToday ? 'Có hiệu lực ngay hôm nay' : `Có hiệu lực từ ${formatDate(effectiveFrom)}`}. Đơn và hóa đơn đã tạo giữ nguyên giá cũ;
                giá thỏa thuận theo từng khách không bị thay đổi.
              </p>
            </div>
          ) : null}

          {submitError ? <InlineNotice variant="error">{submitError}</InlineNotice> : null}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={saving}>Hủy</Button>
          <Button onClick={submit} disabled={saving}>
            {saving ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
            Đặt giá mới
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
