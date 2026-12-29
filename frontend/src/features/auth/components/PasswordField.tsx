import { Eye, EyeOff, Lock } from 'lucide-react'
import { useState } from 'react'
import { cn, Input, Label } from '../../../shared/ui'

interface PasswordFieldProps {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  autoComplete: 'current-password' | 'new-password'
  placeholder?: string
  withLeadingIcon?: boolean
  error?: string
  hint?: string
  disabled?: boolean
}

/** Ô mật khẩu có nút hiện/ẩn và lỗi hiện ngay dưới ô nhập (quy ước giao diện). */
export function PasswordField({
  id,
  label,
  value,
  onChange,
  autoComplete,
  placeholder,
  withLeadingIcon = false,
  error,
  hint,
  disabled,
}: PasswordFieldProps) {
  const [visible, setVisible] = useState(false)
  const hintId = `${id}-hint`
  const errorId = `${id}-error`
  const describedBy = [hint ? hintId : null, error ? errorId : null].filter(Boolean).join(' ') || undefined

  return (
    <div className="space-y-1.5">
      <Label htmlFor={id} className="text-xs font-semibold text-foreground/90">{label}</Label>
      <div className="relative">
        {withLeadingIcon ? (
          <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
        ) : null}
        <Input
          id={id}
          type={visible ? 'text' : 'password'}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          autoComplete={autoComplete}
          disabled={disabled}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={cn(
            'h-11 rounded-xl pr-11',
            withLeadingIcon && 'pl-10',
            error && 'border-destructive focus-visible:ring-destructive/20',
          )}
        />
        <button
          type="button"
          onClick={() => setVisible((previous) => !previous)}
          disabled={disabled}
          aria-label={visible ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
          aria-pressed={visible}
          className="absolute inset-y-0 right-1 flex w-9 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:text-foreground"
        >
          {visible ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
        </button>
      </div>
      {hint ? <p id={hintId} className="text-xs text-muted-foreground">{hint}</p> : null}
      {error ? <p id={errorId} role="alert" className="text-xs font-medium text-destructive">{error}</p> : null}
    </div>
  )
}
