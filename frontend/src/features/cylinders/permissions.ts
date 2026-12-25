import { hasPermission, PERMISSIONS } from '../auth/permissions'
import type { AuthUser } from '../auth/types'

/** Chính sách giao diện vỏ bình. Chỉ theo dõi vỏ đang mượn; luồng cọc/hoàn cọc cũ đã bỏ khỏi baseline. */
export const cylinderPolicy = {
  canViewBorrowed: (user: AuthUser | null) => hasPermission(user, PERMISSIONS.shellRead),
}
