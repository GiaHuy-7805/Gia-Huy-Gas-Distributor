import type { FieldA11y } from './FormField'
import { cn, Input } from '../ui'

export interface NumericInputProps extends Partial<FieldA11y> {
  value: number | null
  onChange: (value: number | null) => void
  disabled?: boolean
  placeholder?: string
  className?: string
  /** Hậu tố hiển thị trong ô, ví dụ `ngày`, `đ`. */
  suffix?: string
  /** Số chữ số tối đa. */
  maxDigits?: number
  /** Nhóm hàng nghìn kiểu Việt Nam (dùng cho tiền). */
  grouped?: boolean
}

const grouping = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 0 })

/** Ô nhập số nguyên không âm: chỉ nhận chữ số, hiển thị đúng định dạng Việt Nam. */
export function NumericInput({ value, onChange, disabled, placeholder, className, suffix, maxDigits = 9, grouped = false, ...a11y }: NumericInputProps) {
  const display = value === null ? '' : grouped ? grouping.format(value) : String(value)
  return (
    <div className="relative">
      <Input
        {...a11y}
        inputMode="numeric"
        autoComplete="off"
        disabled={disabled}
        placeholder={placeholder}
        className={cn('text-right tabular-nums', suffix ? 'pr-12' : undefined, className)}
        value={display}
        onChange={(event) => {
          const digits = event.target.value.replace(/\D/g, '').slice(0, maxDigits)
          onChange(digits === '' ? null : Number(digits))
        }}
      />
      {suffix ? (
        <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground" aria-hidden="true">{suffix}</span>
      ) : null}
    </div>
  )
}
