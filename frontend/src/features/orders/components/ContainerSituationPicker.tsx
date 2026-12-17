import { useId } from 'react'
import { cn } from '../../../shared/ui'
import { CONTAINER_SITUATIONS, SITUATION_ORDER, describeSituationEffect } from '../lib/situations'
import type { ContainerSituation } from '../types'

interface ContainerSituationPickerProps {
  value: ContainerSituation | null
  onChange: (value: ContainerSituation) => void
  quantity: number
  depositPerUnit: number
  productName: string
}

/**
 * Chọn tình huống vỏ V1–V4 bằng nhóm radio (bàn phím: ←/→ hoặc Tab).
 * Dưới nhóm luôn có giải thích nghiệp vụ và tác động tiền/vỏ của tình huống đang chọn.
 */
export function ContainerSituationPicker({ value, onChange, quantity, depositPerUnit, productName }: ContainerSituationPickerProps) {
  const name = useId()
  const effectId = `${name}-effect`
  const selected = value ? CONTAINER_SITUATIONS[value] : null

  return (
    <div className="space-y-2">
      <fieldset aria-describedby={selected ? effectId : undefined}>
        <legend className="mb-1.5 text-xs font-semibold text-muted-foreground">Tình huống vỏ — {productName}</legend>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {SITUATION_ORDER.map((code) => {
            const info = CONTAINER_SITUATIONS[code]
            const checked = value === code
            return (
              <label
                key={code}
                className={cn(
                  'flex cursor-pointer flex-col rounded-lg border bg-card px-3 py-2 text-sm transition-colors duration-fast hover:bg-muted/60',
                  'has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring has-[:focus-visible]:ring-offset-2 has-[:focus-visible]:ring-offset-background',
                  checked && 'border-primary bg-primary/5 ring-1 ring-primary',
                )}
              >
                <input
                  type="radio"
                  name={name}
                  value={code}
                  checked={checked}
                  onChange={() => onChange(code)}
                  className="sr-only"
                />
                <span className="font-bold">{code}</span>
                <span className="text-xs text-muted-foreground">{info.shortLabel}</span>
              </label>
            )
          })}
        </div>
      </fieldset>

      {selected && value ? (
        <div id={effectId} className="rounded-lg border border-dashed bg-muted/40 p-3 text-sm">
          <p className="font-semibold">{selected.code} · {selected.title}</p>
          <p className="mt-0.5 text-muted-foreground">{selected.explanation}</p>
          <ul className="mt-2 space-y-0.5 text-xs font-medium">
            {describeSituationEffect(value, quantity, depositPerUnit).map((line) => (
              <li key={line} className="flex gap-2"><span aria-hidden="true">•</span><span>{line}</span></li>
            ))}
          </ul>
        </div>
      ) : (
        <p id={effectId} className="text-xs text-destructive">Chọn một tình huống vỏ để tính tiền và vỏ.</p>
      )}
    </div>
  )
}
