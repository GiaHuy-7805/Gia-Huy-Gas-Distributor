import type { ReactNode } from 'react'
import { cn } from '../ui'

export interface ChoiceOption<T extends string> {
  value: T
  label: string
  description?: ReactNode
}

interface ChoiceGroupProps<T extends string> {
  legend: string
  name: string
  value: T | null
  options: readonly ChoiceOption<T>[]
  onChange: (value: T) => void
  disabled?: boolean
  error?: string
  required?: boolean
  className?: string
}

/** Nhóm lựa chọn một trong nhiều (radio thật, thao tác được bằng bàn phím), hiển thị dạng thẻ. */
export function ChoiceGroup<T extends string>({ legend, name, value, options, onChange, disabled, error, required, className }: ChoiceGroupProps<T>) {
  return (
    <fieldset className={cn('space-y-2', className)} disabled={disabled} aria-invalid={Boolean(error)}>
      <legend className="text-sm font-semibold">
        {legend}
        {required ? <span className="ml-0.5 text-destructive" aria-hidden="true">*</span> : null}
      </legend>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {options.map((option) => (
          <label
            key={option.value}
            className={cn(
              'flex cursor-pointer gap-3 rounded-lg border bg-card p-3 transition-colors duration-fast hover:bg-muted/50 has-[:checked]:border-primary has-[:checked]:bg-primary/5 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring',
              disabled ? 'cursor-not-allowed opacity-70' : undefined,
            )}
          >
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={value === option.value}
              onChange={() => onChange(option.value)}
              className="mt-1 h-4 w-4 shrink-0 accent-[hsl(var(--primary))]"
            />
            <span className="min-w-0">
              <span className="block text-sm font-semibold">{option.label}</span>
              {option.description ? <span className="mt-0.5 block text-xs text-muted-foreground">{option.description}</span> : null}
            </span>
          </label>
        ))}
      </div>
      {error ? <p role="alert" className="text-xs font-medium text-destructive">{error}</p> : null}
    </fieldset>
  )
}
