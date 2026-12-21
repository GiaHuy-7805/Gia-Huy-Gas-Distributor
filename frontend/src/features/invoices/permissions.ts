import { hasPermission, PERMISSIONS } from '../auth/permissions'
import type { AuthUser } from '../auth/types'

/**
 * Chính sách giao diện cho Hóa đơn: chỉ ADMIN/MANAGER xem và in. Không còn phạm vi "hóa đơn của đơn mình giao"
 * vì người giao hàng không có tài khoản. Hóa đơn đã phát hành không có thao tác sửa nên không có `canEdit` (BR-20).
 * Backend mới là nơi chặn thật.
 */
const isManagerOrOwner = (user: AuthUser | null) => user?.roles.some((role) => role === 'ADMIN' || role === 'MANAGER') ?? false

export const invoicePolicy = {
  canView: (user: AuthUser | null) => isManagerOrOwner(user) && hasPermission(user, PERMISSIONS.invoiceRead),
  canPrint: (user: AuthUser | null) => isManagerOrOwner(user) && hasPermission(user, PERMISSIONS.invoicePrint),
}
