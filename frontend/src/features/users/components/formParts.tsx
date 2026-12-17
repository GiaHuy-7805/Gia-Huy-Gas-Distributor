import { AlertCircle } from 'lucide-react'
import { useId, type ReactNode } from 'react'
import { ROLE_LABELS, ROLES, type Role } from '../../auth/types'
import { Badge, Label, cn } from '../../../shared/ui'

interface FieldRenderProps {
  id: string
  'aria-invalid': boolean
  'aria-describedby': string | undefined
}

interface FieldProps {
  label: string
  required?: boolean
  error?: string
  hint?: string
  children: (props: FieldRenderProps) => ReactNode
}

/** Nhãn + ô nhập + lỗi ngay dưới ô (quy ước giao diện: lỗi nhập liệu hiện dưới ô nhập). */
export function Field({ label, required = false, error, hint, children }: FieldProps) {
  const id = useId()
  const messageId = `${id}-message`
  const hasMessage = Boolean(error || hint)
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>
        {label}
        {required ? <span className="ml-0.5 text-destructive" aria-hidden="true">*</span> : null}
      </Label>
      {children({ id, 'aria-invalid': Boolean(error), 'aria-describedby': hasMessage ? messageId : undefined })}
      {hasMessage ? (
        <p id={messageId} className={cn('text-xs', error ? 'font-medium text-destructive' : 'text-muted-foreground')}>
          {error ?? hint}
        </p>
      ) : null}
    </div>
  )
}

/** Lỗi không gắn với một ô nhập cụ thể (ví dụ backend từ chối theo quy tắc nghiệp vụ). */
export function FormAlert({ message }: { message: string | null }) {
  if (!message) return null
  return (
    <div role="alert" className="flex items-start gap-2 rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <p>{message}</p>
    </div>
  )
}

/** Mô tả vai trò lấy từ docs/01-nghiep-vu/Phan quyen, mục 1. */
const ROLE_DESCRIPTIONS: Record<Role, string> = {
  ADMIN: 'Toàn quyền, cấu hình danh mục, giá, người dùng.',
  MANAGER: 'Điều hành kho, khách hàng, công nợ, xem báo cáo.',
  STAFF: 'Lập đơn, thu tiền, in hóa đơn.',
  SHIPPER: 'Được phân công đơn, thu vỏ, thu tiền khi giao.',
}

interface RolePickerProps {
  value: Role | null
  onChange: (role: Role) => void
  disabled?: boolean
  /** Vai trò không cho chọn (kèm lý do hiển thị bằng `title`). */
  disabledRoles?: Partial<Record<Role, string>>
  error?: string
  legend: string
}

/** Chọn đúng một vai trò bằng radio gốc của trình duyệt (hỗ trợ bàn phím và trình đọc màn hình). */
export function RolePicker({ value, onChange, disabled = false, disabledRoles, error, legend }: RolePickerProps) {
  const name = useId()
  return (
    <fieldset className="space-y-2" aria-invalid={Boolean(error)}>
      <legend className="text-sm font-semibold text-foreground">
        {legend}
        <span className="ml-0.5 text-destructive" aria-hidden="true">*</span>
      </legend>
      <div className="grid gap-2 sm:grid-cols-2">
        {ROLES.map((role) => {
          const blockedReason = disabledRoles?.[role]
          const isDisabled = disabled || Boolean(blockedReason)
          const checked = value === role
          return (
            <label
              key={role}
              title={blockedReason}
              className={cn(
                'flex cursor-pointer items-start gap-3 rounded-lg border bg-card p-3 text-sm transition-colors duration-fast hover:bg-muted/60 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring',
                checked && 'border-primary bg-primary/5',
                isDisabled && 'cursor-not-allowed opacity-60 hover:bg-card',
              )}
            >
              <input
                type="radio"
                name={name}
                value={role}
                checked={checked}
                disabled={isDisabled}
                onChange={() => onChange(role)}
                className="mt-1 h-4 w-4 shrink-0 accent-[hsl(var(--primary))]"
              />
              <span className="min-w-0">
                <span className="flex flex-wrap items-center gap-2 font-semibold">
                  {ROLE_LABELS[role]}
                  <Badge variant="secondary" className="font-mono text-[11px]">{role}</Badge>
                </span>
                <span className="mt-0.5 block text-xs text-muted-foreground">{ROLE_DESCRIPTIONS[role]}</span>
              </span>
            </label>
          )
        })}
      </div>
      {error ? <p role="alert" className="text-xs font-medium text-destructive">{error}</p> : null}
    </fieldset>
  )
}
