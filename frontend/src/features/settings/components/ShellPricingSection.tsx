import { FieldError } from '../../../shared/components/FieldError'
import { NumberInput } from '../../../shared/components/NumberInput'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../../shared/ui'
import { BUYBACK_CONDITIONS, BUYBACK_CONDITION_LABELS, SHELL_SIZES, SHELL_SIZE_LABELS } from '../../orders/lib/shellPricing'
import type { ShellBuybackCondition, ShellSize } from '../../orders/types'
import type { ShellPricingDraft } from '../types'
import { buybackPriceKey, salePriceKey } from '../utils'
import { SettingsSection } from './SettingsSection'

interface ShellPricingSectionProps {
  value: ShellPricingDraft
  errors: Record<string, string | undefined>
  onSaleChange: (size: ShellSize, value: number | null) => void
  onBuybackChange: (condition: ShellBuybackCondition, size: ShellSize, value: number | null) => void
}

interface PriceRow {
  id: string
  label: string
  hint?: string
  group?: string
  read: (size: ShellSize) => number | null
  errorKey: (size: ShellSize) => string
  write: (size: ShellSize, value: number | null) => void
}

/** Bảng 8 ô giá vỏ theo loại bình: giá vỏ bán cho khách và 3 mức thu mua. Chỉ ADMIN chỉnh (cả trang Cài đặt là chỉ ADMIN). */
export function ShellPricingSection({ value, errors, onSaleChange, onBuybackChange }: ShellPricingSectionProps) {
  const rows: PriceRow[] = [
    {
      id: 'sale',
      label: 'Giá vỏ bán cho khách',
      hint: 'Cộng sẵn vào đơn nháp, mỗi vỏ.',
      read: (size) => value.salePrice[size],
      errorKey: salePriceKey,
      write: onSaleChange,
    },
    ...BUYBACK_CONDITIONS.map<PriceRow>((condition) => ({
      id: `buyback-${condition}`,
      label: `Thu mua vỏ: ${BUYBACK_CONDITION_LABELS[condition].toLocaleLowerCase('vi')}`,
      hint: condition === 'CUNG_HANG_MOI' ? 'Trừ vào đơn khi quản lý chọn “Thu vỏ mới”.' : undefined,
      read: (size) => value.buyback[condition][size],
      errorKey: (size) => buybackPriceKey(condition, size),
      write: (size, next) => onBuybackChange(condition, size, next),
    })),
  ]

  return (
    <SettingsSection
      title="Giá vỏ bình"
      description="Một bảng giá theo loại bình. Giá vỏ bán được cộng sẵn vào đơn nháp; giá thu mua được trừ vào đơn khi khách bán lại một vỏ dư. Bình 12kg là bình nhỏ, bình 45kg là bình lớn."
    >
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Hạng mục</TableHead>
            {SHELL_SIZES.map((size) => (
              <TableHead key={size} className="text-right">{SHELL_SIZE_LABELS[size]}</TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={row.id}>
              <TableCell className="min-w-[14rem]">
                <p className="font-semibold">{row.label}</p>
                {row.hint ? <p className="text-xs text-muted-foreground">{row.hint}</p> : null}
              </TableCell>
              {SHELL_SIZES.map((size) => {
                const key = row.errorKey(size)
                const inputId = `param-${key.replaceAll(':', '-')}`
                const error = errors[key]
                return (
                  <TableCell key={size} className="min-w-[10rem] align-top">
                    <NumberInput
                      id={inputId}
                      aria-label={`${row.label} · ${SHELL_SIZE_LABELS[size].toLocaleLowerCase('vi')}`}
                      aria-invalid={error ? true : undefined}
                      aria-describedby={error ? `${inputId}-error` : undefined}
                      value={row.read(size)}
                      suffix="đ"
                      maxDigits={9}
                      onChange={(next) => row.write(size, next)}
                    />
                    <FieldError id={`${inputId}-error`} message={error} />
                  </TableCell>
                )
              })}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </SettingsSection>
  )
}