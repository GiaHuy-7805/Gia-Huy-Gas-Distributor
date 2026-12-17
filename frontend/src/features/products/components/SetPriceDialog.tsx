import { CalendarClock } from 'lucide-react'
import { useId, useState } from 'react'
import { getErrorMessage, getFieldErrors } from '../../../shared/api/errors'
import { MoneyInput } from '../../../shared/components/MoneyInput'
import {
  Alert, Button, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, Input, Label,
} from '../../../shared/ui'
import { formatDateKey, formatVnd, getVietnamDateKey } from '../../../shared/utils/format'
import { validateNewPrice, type PriceValidationErrors } from '../lib/priceHistory'
import { productService } from '../services/productService'
import type { ProductDetail } from '../types'

interface SetPriceDialogProps {
  open: boolean
  product: ProductDetail
  onOpenChange: (open: boolean) => void
  onSaved: (product: ProductDetail) => void
}

/** Đặt mức giá mới kèm ngày bắt đầu (BR-25). Hiển thị rõ tác động trước khi xác nhận; chỉ ADMIN mở được. */
export function SetPriceDialog({ open, product, onOpenChange, onSaved }: SetPriceDialogProps) {
  const today = getVietnamDateKey()
  const id = useId()
  const [price, setPrice] = useState(0)
  const [validFrom, setValidFrom] = useState(today)
  const [note, setNote] = useState('')
  const [errors, setErrors] = useState<PriceValidationErrors>({})
  const [saving, setSaving] = useState(false)
  const [serverError, setServerError] = useState<string | null>(null)

  const reset = () => { setPrice(0); setValidFrom(today); setNote(''); setErrors({}); setServerError(null) }

  const submit = async () => {
    const found = validateNewPrice({ price, validFrom }, product.priceHistory, today)
    setErrors(found)
    if (found.price || found.validFrom) return
    setSaving(true)
    setServerError(null)
    try {
      const updated = await productService.schedulePrice(product.id, { price, validFrom, note })
      reset()
      onSaved(updated)
    } catch (error) {
      const fields = getFieldErrors(error)
      if (fields.price || fields.validFrom) setErrors({ price: fields.price, validFrom: fields.validFrom })
      else setServerError(getErrorMessage(error, 'Không đặt được giá mới. Vui lòng thử lại.'))
    } finally {
      setSaving(false)
    }
  }

  const immediate = validFrom === today
  return (
    <Dialog open={open} onOpenChange={(next) => { if (saving) return; if (!next) reset(); onOpenChange(next) }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Đặt giá mặc định mới</DialogTitle>
          <DialogDescription>{product.name} · {product.code}</DialogDescription>
        </DialogHeader>

        <div className="mt-4 space-y-4">
          {serverError ? <Alert variant="destructive">{serverError}</Alert> : null}
          <div className="space-y-1.5">
            <Label htmlFor={`${id}-price`}>Giá mới <span className="text-destructive" aria-hidden="true">*</span></Label>
            <MoneyInput id={`${id}-price`} value={price} invalid={Boolean(errors.price)} describedBy={errors.price ? `${id}-price-err` : undefined} onChange={(n) => setPrice(n ?? 0)} />
            {errors.price ? <p id={`${id}-price-err`} role="alert" className="text-sm font-medium text-destructive">{errors.price}</p> : null}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor={`${id}-from`}>Áp dụng từ ngày <span className="text-destructive" aria-hidden="true">*</span></Label>
            <Input id={`${id}-from`} type="date" min={today} value={validFrom} aria-invalid={errors.validFrom ? true : undefined} aria-describedby={errors.validFrom ? `${id}-from-err` : undefined} onChange={(e) => setValidFrom(e.target.value)} />
            {errors.validFrom ? <p id={`${id}-from-err`} role="alert" className="text-sm font-medium text-destructive">{errors.validFrom}</p> : null}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor={`${id}-note`}>Ghi chú <span className="font-normal text-muted-foreground">(không bắt buộc)</span></Label>
            <Input id={`${id}-note`} value={note} maxLength={200} placeholder="Lý do đổi giá…" onChange={(e) => setNote(e.target.value)} />
          </div>

          <div className="rounded-lg bg-muted/60 p-3 text-sm" aria-label="Tác động của việc đổi giá">
            <p className="mb-1 flex items-center gap-2 font-semibold"><CalendarClock className="h-4 w-4" aria-hidden="true" /> Tác động</p>
            <ul className="list-disc space-y-1 pl-5 text-muted-foreground">
              <li>
                Giá hiện tại {product.currentPrice === null ? 'chưa có' : <strong className="text-foreground">{formatVnd(product.currentPrice)}</strong>}
                {price > 0 ? <> → <strong className="text-foreground">{formatVnd(price)}</strong></> : null}
                {' '}{immediate ? 'có hiệu lực ngay hôm nay.' : `giữ nguyên đến hết ngày ${formatDateKey(validFrom)}, mức mới áp dụng từ ${formatDateKey(validFrom)}.`}
              </li>
              <li>Mức giá cũ được giữ trong lịch sử giá, không bị ghi đè (BR-25).</li>
              <li>Đơn và hóa đơn đã tạo giữ nguyên giá đã chụp (BR-09). Giá thỏa thuận của khách vẫn ưu tiên hơn giá mặc định.</li>
            </ul>
          </div>
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" disabled={saving} onClick={() => { reset(); onOpenChange(false) }}>Hủy</Button>
          <Button type="button" disabled={saving} onClick={() => void submit()}>{saving ? 'Đang lưu…' : 'Xác nhận đặt giá'}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
