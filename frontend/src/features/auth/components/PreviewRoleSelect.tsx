import { useId } from 'react'
import { Label, Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../../shared/ui'
import { PREVIEW_ROLES } from '../useEffectiveRole'
import { ROLE_LABELS, type Role } from '../types'

interface PreviewRoleSelectProps {
  value: Role
  onChange: (role: Role) => void
}

/** Bộ chọn vai trò xem thử (chỉ hiện khi chưa có đăng nhập thật). */
export function PreviewRoleSelect({ value, onChange }: PreviewRoleSelectProps) {
  const selectId = useId()
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-2">
      <Label htmlFor={selectId} className="shrink-0 whitespace-nowrap">Vai trò xem thử</Label>
      <Select value={value} onValueChange={(next) => onChange(next as Role)}>
        <SelectTrigger id={selectId} className="h-9 w-full max-w-72 whitespace-nowrap sm:w-72"><SelectValue /></SelectTrigger>
        <SelectContent>
          {PREVIEW_ROLES.map((role) => (
            <SelectItem key={role} value={role}>{role} · {ROLE_LABELS[role]}</SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}
