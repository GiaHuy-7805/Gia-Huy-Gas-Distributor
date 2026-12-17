import { Minus, Plus } from 'lucide-react'
import { useState } from 'react'
import { MAX_LINE_QUANTITY } from '../lib/calculator'
import { Button, cn, Input } from '../../../shared/ui'

interface QuantityStepperProps {
  value: number
  onChange: (value: number) => void
  /** Tên sản phẩm cho trình đọc màn hình. */
  productName: string
  invalid?: boolean
}

/**
 * Bộ chỉnh số lượng: nút −/+ và ô nhập. Khi đang gõ giữ chuỗi cục bộ để gõ được ô trống;
 * rời ô thì chốt về số nguyên hợp lệ ≥ 1.
 */
export function QuantityStepper({ value, onChange, productName, invalid = false }: QuantityStepperProps) {
  const [draft, setDraft] = useState<string | null>(null)

  const commit = (text: string) => {
    const parsed = Number.parseInt(text, 10)
    onChange(Number.isNaN(parsed) ? 1 : Math.min(MAX_LINE_QUANTITY, Math.max(1, parsed)))
    setDraft(null)
  }

  return (
    <div className="inline-flex items-center gap-1" role="group" aria-label={`Số lượng ${productName}`}>
      <Button
        type="button"
        variant="outline"
        size="icon"
        className="h-9 w-9"
        onClick={() => onChange(Math.max(1, value - 1))}
        disabled={value <= 1}
        aria-label={`Giảm số lượng ${productName}`}
      >
        <Minus className="h-4 w-4" aria-hidden="true" />
      </Button>
      <Input
        inputMode="numeric"
        className={cn('h-9 w-16 px-1 text-center font-semibold tabular-nums', invalid && 'border-destructive')}
        value={draft ?? String(value)}
        aria-label={`Nhập số lượng ${productName}`}
        aria-invalid={invalid || undefined}
        onFocus={(event) => event.target.select()}
        onChange={(event) => {
          const text = event.target.value.replace(/\D/g, '').slice(0, 3)
          setDraft(text)
          const parsed = Number.parseInt(text, 10)
          if (!Number.isNaN(parsed) && parsed >= 1) onChange(Math.min(MAX_LINE_QUANTITY, parsed))
        }}
        onBlur={(event) => commit(event.target.value)}
      />
      <Button
        type="button"
        variant="outline"
        size="icon"
        className="h-9 w-9"
        onClick={() => onChange(Math.min(MAX_LINE_QUANTITY, value + 1))}
        disabled={value >= MAX_LINE_QUANTITY}
        aria-label={`Tăng số lượng ${productName}`}
      >
        <Plus className="h-4 w-4" aria-hidden="true" />
      </Button>
    </div>
  )
}
