import { env } from '../../shared/config/env'
import { hasPermission } from '../auth/permissions'
import type { AuthUser } from '../auth/types'

/** Mã quyền do backend cấp (migration V2). ADMIN và MANAGER có `INVENTORY_WRITE`; STAFF chỉ có `INVENTORY_READ`. */
export const INVENTORY_PERMISSIONS = {
  read: 'INVENTORY_READ',
  write: 'INVENTORY_WRITE',
} as const

/**
 * Có được nhập kho / điều chỉnh kho không (ẩn/hiện nút cho gọn, KHÔNG phải bảo mật; backend kiểm tra cuối).
 * Khi route guard đang tắt (chưa có đăng nhập thật, giai đoạn xem trước) thì cho phép để xem được giao diện.
 */
export function canWriteInventory(user: AuthUser | null): boolean {
  if (!env.enforceRouteGuard) return true
  return hasPermission(user, INVENTORY_PERMISSIONS.write)
}
