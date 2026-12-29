import { hasPermission } from '../auth/permissions'
import type { AuthUser } from '../auth/types'

export const AUDIT_PERMISSION_READ = 'AUDIT_READ'

export function canViewAuditLog(user: AuthUser | null): boolean {
  return hasPermission(user, AUDIT_PERMISSION_READ)
}
