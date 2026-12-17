import { useId, type ChangeEvent } from 'react'
import { cn, Input } from '../ui'
import type { FieldA11yProps } from './FormField'

interface MoneyInputProps extends Partial<FieldA11yProps> {
  /** VND số nguyên; null biểu thị người dùng chưa nhập. */
  value: number | null
  onChange: (value: number | null) => void
  disabled?: boolean
  invalid?: boolean
  describedBy?: string
  className?: string
  'aria-label'?: string
}

const MAX_DIGITS = 12
const grouped = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 0 })

/** Ô nhập tiền VND: chỉ nhận chữ số, hiển thị nhóm hàng nghìn và hậu tố đ. */
export function MoneyInput({
  value, onChange, id, disabled, invalid, describedBy, className,
  'aria-invalid': ariaInvalid, 'aria-describedby': ariaDescribedBy, 'aria-label': ariaLabel,
}: MoneyInputProps) {
  const fallbackId = useId()

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    const digits = event.target.value.replace(/\D/g, '').slice(0, MAX_DIGITS)
    onChange(digits === '' ? null : Number(digits))
  }

  return (
    <div className={cn('relative', className)}>
      <Input
        id={id ?? fallbackId}
        inputMode="numeric"
        autoComplete="off"
        className={cn('pr-8 text-right font-semibold tabular-nums', (invalid ?? ariaInvalid) && 'border-destructive focus-visible:ring-destructive/20')}
        value={value === null ? '' : grouped.format(value)}
        onChange={handleChange}
        onFocus={(event) => event.target.select()}
        disabled={disabled}
        aria-invalid={invalid ?? ariaInvalid ?? undefined}
        aria-describedby={describedBy ?? ariaDescribedBy}
        aria-label={ariaLabel}
      />
      <span aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">đ</span>
    </div>
  )
}
