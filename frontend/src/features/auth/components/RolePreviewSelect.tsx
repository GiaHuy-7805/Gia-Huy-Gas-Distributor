import { Eye } from 'lucide-react'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../../shared/ui'
import { ROLE_LABELS, ROLES, type Role } from '../types'

interface RolePreviewSelectProps {
  value: Role
  onChange: (role: Role) => void
}

/** Ô chọn vai trò xem thử (demo). Chỉ hiển thị khi `usePreviewUser().canPreview` là true. */
export function RolePreviewSelect({ value, onChange }: RolePreviewSelectProps) {
  return (
    <div className="flex items-center gap-2 rounded-lg border border-dashed bg-card p-2 text-sm" role="group" aria-label="Xem thử theo vai trò (demo)">
      <Eye className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
      <span className="whitespace-nowrap text-muted-foreground">Xem thử với vai trò</span>
      <div className="w-48">
        <Select value={value} onValueChange={(next) => onChange(next as Role)}>
          <SelectTrigger className="h-9" aria-label="Vai trò xem thử"><SelectValue /></SelectTrigger>
          <SelectContent>
            {ROLES.map((role) => (
              <SelectItem key={role} value={role}>{role} · {ROLE_LABELS[role]}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </div>
  )
}
