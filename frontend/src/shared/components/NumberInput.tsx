import { useState } from 'react'
import { formatQuantity } from '../utils/format'
import { cn, Input, type InputProps } from '../ui'

interface NumberInputProps extends Omit<InputProps, 'value' | 'onChange' | 'type' | 'inputMode' | 'defaultValue'> {
  /** `null` = chưa nhập. Chỉ nhận số nguyên không âm (VND là số nguyên, BR-21). */
  value: number | null
  onChange: (value: number | null) => void
  /** Đơn vị hiển thị cuối ô: `đ`, `ngày`... */
  suffix?: string
  maxDigits?: number
}

/**
 * Ô nhập số nguyên: khi đang gõ hiện số thô (không nhảy con trỏ), khi rời ô hiện dạng `1.234.000`.
 * Chỉ định dạng và nhập liệu; backend mới là nơi tính toán và kiểm tra cuối cùng.
 */
export function NumberInput({ value, onChange, suffix, maxDigits = 12, className, onFocus, onBlur, ...rest }: NumberInputProps) {
  const [editingText, setEditingText] = useState<string | null>(null)
  const display = editingText ?? (value === null ? '' : formatQuantity(value))

  return (
    <div className="relative">
      <Input
        {...rest}
        inputMode="numeric"
        autoComplete="off"
        value={display}
        className={cn('text-right tabular-nums', suffix ? 'pr-12' : undefined, className)}
        onFocus={(event) => {
          setEditingText(value === null ? '' : String(value))
          onFocus?.(event)
        }}
        onChange={(event) => {
          const digits = event.target.value.replace(/\D/g, '').replace(/^0+(?=\d)/, '').slice(0, maxDigits)
          setEditingText(digits)
          onChange(digits === '' ? null : Number(digits))
        }}
        onBlur={(event) => {
          setEditingText(null)
          onBlur?.(event)
        }}
      />
      {suffix ? (
        <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-muted-foreground" aria-hidden="true">
          {suffix}
        </span>
      ) : null}
    </div>
  )
}
