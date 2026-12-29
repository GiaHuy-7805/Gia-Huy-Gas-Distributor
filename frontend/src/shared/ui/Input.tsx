import { DatePicker } from 'antd'
import dayjs, { type Dayjs } from 'dayjs'
import type { ChangeEvent, ComponentPropsWithRef } from 'react'
import { cn } from './utils'

export interface InputProps extends ComponentPropsWithRef<'input'> {}

function parseIsoDate(raw: unknown): Dayjs | null {
  if (typeof raw !== 'string' || !raw.trim()) return null
  const strict = dayjs(raw, 'YYYY-MM-DD', true)
  if (strict.isValid()) return strict
  const fallback = dayjs(raw)
  return fallback.isValid() ? fallback : null
}

export function Input({ className, type = 'text', ...props }: InputProps) {
  if (type === 'date') {
    const {
      id,
      name,
      value,
      defaultValue,
      min,
      max,
      disabled,
      readOnly,
      required,
      placeholder,
      onChange,
      onBlur,
      'aria-invalid': ariaInvalid,
      'aria-label': ariaLabel,
      'aria-describedby': ariaDescribedBy,
    } = props

    const parsedValue = parseIsoDate(value)
    const parsedDefault = parseIsoDate(defaultValue)
    const minDay = parseIsoDate(min)
    const maxDay = parseIsoDate(max)
    const isError = ariaInvalid === true || ariaInvalid === 'true'

    return (
      <DatePicker
        id={id}
        name={name}
        value={value !== undefined ? parsedValue : undefined}
        defaultValue={value === undefined ? parsedDefault ?? undefined : undefined}
        format="DD/MM/YYYY"
        placeholder={placeholder ?? 'Chọn ngày'}
        disabled={disabled || readOnly}
        allowClear={!required}
        status={isError ? 'error' : undefined}
        aria-label={ariaLabel}
        aria-describedby={ariaDescribedBy}
        className={cn('w-full', className)}
        disabledDate={
          minDay || maxDay
            ? (current) => {
                if (minDay && current.isBefore(minDay, 'day')) return true
                if (maxDay && current.isAfter(maxDay, 'day')) return true
                return false
              }
            : undefined
        }
        onChange={(next: Dayjs | null) => {
          const nextValue = next ? next.format('YYYY-MM-DD') : ''
          onChange?.({
            target: { value: nextValue, name: name ?? '', id: id ?? '' },
            currentTarget: { value: nextValue, name: name ?? '', id: id ?? '' },
          } as ChangeEvent<HTMLInputElement>)
        }}
        onBlur={onBlur as never}
      />
    )
  }

  return (
    <input
      type={type}
      className={cn(
        'flex h-8 w-full rounded-md border border-input bg-card px-3 py-1 text-sm text-foreground transition-colors duration-fast placeholder:text-muted-foreground/75 hover:border-primary focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/20 disabled:cursor-not-allowed disabled:bg-muted disabled:opacity-70',
        className,
      )}
      {...props}
    />
  )
}
