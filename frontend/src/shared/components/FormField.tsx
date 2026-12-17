import { useId, type ReactNode } from 'react'
import { Label } from '../ui'

export interface FieldA11yProps {
  id: string
  'aria-invalid': true | undefined
  'aria-describedby': string | undefined
}

/** Alias maintained for inputs that use the shorter historical name. */
export type FieldA11y = FieldA11yProps

export interface FormFieldProps {
  id?: string
  label: string
  required?: boolean
  error?: string
  hint?: ReactNode
  helper?: ReactNode
  className?: string
  /** Render-prop receives an id and matching accessibility attributes for the control. */
  children: (field: FieldA11yProps) => ReactNode
}

/** Khung một trường biểu mẫu: nhãn, gợi ý, lỗi dưới ô nhập; hỗ trợ id ổn định cho liên kết form. */
export function FormField({ id: suppliedId, label, required = false, error, hint, helper, className, children }: FormFieldProps) {
  const generatedId = useId()
  const id = suppliedId ?? generatedId
  const helperContent = hint ?? helper
  const hintId = helperContent ? `${id}-hint` : undefined
  const errorId = error ? `${id}-error` : undefined
  const describedBy = [hintId, errorId].filter(Boolean).join(' ') || undefined

  return (
    <div className={className ? `space-y-1.5 ${className}` : 'space-y-1.5'}>
      <Label htmlFor={id}>
        {label}
        {required ? <span className="text-destructive" aria-hidden="true"> *</span> : null}
      </Label>
      {children({ id, 'aria-invalid': error ? true : undefined, 'aria-describedby': describedBy })}
      {helperContent ? <p id={hintId} className="text-xs text-muted-foreground">{helperContent}</p> : null}
      {error ? <p id={errorId} role="alert" className="text-sm font-medium text-destructive">{error}</p> : null}
    </div>
  )
}
