import type { FieldErrors } from '../../../shared/api/types'
import { FormField } from '../../../shared/components/FormField'
import { MoneyInput } from '../../../shared/components/MoneyInput'
import { Input, Select, SelectContent, SelectItem, SelectTrigger, SelectValue, Textarea } from '../../../shared/ui'
import { formatVnd } from '../../../shared/utils/format'
import { PRICE_MODE_LABELS } from '../rules'
import type { AgreedPriceMode, ProductRef } from '../types'
import type { AgreedPriceFormRow } from '../validation'

interface AgreedPriceFieldsProps {
  row: AgreedPriceFormRow
  /** Tiền tố khóa lỗi và id, ví dụ `prices.0` hoặc `dialog`. */
  prefix: string
  errors: FieldErrors
  products: readonly ProductRef[]
  disabled?: boolean
  onChange: (patch: Partial<AgreedPriceFormRow>) => void
}

const MODES: readonly AgreedPriceMode[] = ['GIA_CO_DINH', 'GIAM_THEO_DON_VI']
const idOf = (prefix: string, field: string) => `cf-${prefix.replace(/\./g, '-')}-${field}`

/** Các trường của một mức giá thỏa thuận (BR-07): sản phẩm, giá/chiết khấu, hiệu lực, ghi chú. */
export function AgreedPriceFields({ row, prefix, errors, products, disabled, onChange }: AgreedPriceFieldsProps) {
  const product = products.find((item) => item.id === row.productId)
  const referencePrice =
    product && row.value !== null
      ? row.mode === 'GIA_CO_DINH'
        ? row.value
        : Math.max(0, product.defaultPrice - row.value)
      : null

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <FormField id={idOf(prefix, 'productId')} label="Sản phẩm" required error={errors[`${prefix}.productId`]}>
        {(a11y) => (
          <Select value={row.productId || undefined} onValueChange={(productId) => onChange({ productId })} disabled={disabled}>
            <SelectTrigger {...a11y}><SelectValue placeholder="Chọn sản phẩm" /></SelectTrigger>
            <SelectContent>
              {products.map((item) => (
                <SelectItem key={item.id} value={item.id}>{item.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </FormField>

      <FormField id={idOf(prefix, 'mode')} label="Cách đặt giá" required>
        {(a11y) => (
          <Select value={row.mode} onValueChange={(mode) => onChange({ mode: MODES.find((item) => item === mode) ?? 'GIA_CO_DINH' })} disabled={disabled}>
            <SelectTrigger {...a11y}><SelectValue /></SelectTrigger>
            <SelectContent>
              {MODES.map((mode) => (
                <SelectItem key={mode} value={mode}>{PRICE_MODE_LABELS[mode]}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </FormField>

      <FormField
        id={idOf(prefix, 'value')}
        label={row.mode === 'GIA_CO_DINH' ? `Đơn giá thỏa thuận${product ? ` (/${product.unit})` : ''}` : `Số tiền giảm${product ? ` (/${product.unit})` : ''}`}
        required
        error={errors[`${prefix}.value`]}
        hint={
          product ? (
            <>
              Giá mặc định hiện tại: {formatVnd(product.defaultPrice)}
              {referencePrice !== null ? <> · Đơn giá tham khảo: <strong>{formatVnd(referencePrice)}</strong> (giá áp dụng thật do hệ thống tính khi lập đơn)</> : null}
            </>
          ) : undefined
        }
      >
        {(a11y) => <MoneyInput {...a11y} value={row.value} onChange={(value) => onChange({ value })} disabled={disabled} />}
      </FormField>

      <div className="grid grid-cols-2 gap-4">
        <FormField id={idOf(prefix, 'startDate')} label="Bắt đầu hiệu lực" required error={errors[`${prefix}.startDate`]}>
          {(a11y) => <Input {...a11y} type="date" value={row.startDate} onChange={(event) => onChange({ startDate: event.target.value })} disabled={disabled} />}
        </FormField>
        <FormField id={idOf(prefix, 'endDate')} label="Hết hiệu lực" error={errors[`${prefix}.endDate`]} hint="Để trống nếu chưa đặt hạn.">
          {(a11y) => <Input {...a11y} type="date" value={row.endDate} min={row.startDate || undefined} onChange={(event) => onChange({ endDate: event.target.value })} disabled={disabled} />}
        </FormField>
      </div>

      <FormField id={idOf(prefix, 'note')} label="Ghi chú" className="sm:col-span-2">
        {(a11y) => <Textarea {...a11y} rows={2} value={row.note} maxLength={500} onChange={(event) => onChange({ note: event.target.value })} disabled={disabled} placeholder="Ví dụ: thỏa thuận mua đều 3–4 bình/tuần" />}
      </FormField>
    </div>
  )
}
