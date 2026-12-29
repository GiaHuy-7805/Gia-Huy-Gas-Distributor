import { hasPermission, PERMISSIONS } from '../auth/permissions'
import type { AuthUser } from '../auth/types'

export const cylinderPolicy = {
  canViewBorrowed: (user: AuthUser | null) => hasPermission(user, PERMISSIONS.shellRead),
}
