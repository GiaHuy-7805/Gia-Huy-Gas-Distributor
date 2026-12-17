import { hasPermission } from '../auth/permissions'
import type { AuthUser } from '../auth/types'

/** Mã quyền từ migration backend V2: `AUDIT_READ` chỉ được cấp cho ADMIN (UC-22). */
export const AUDIT_PERMISSION_READ = 'AUDIT_READ'

/** Giao diện chỉ ẩn/hiện; backend mới là nơi kiểm tra cuối cùng. */
export function canViewAuditLog(user: AuthUser | null): boolean {
  return hasPermission(user, AUDIT_PERMISSION_READ)
}
