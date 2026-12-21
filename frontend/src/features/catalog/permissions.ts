import type { AuthUser } from '../auth/types'
import { hasPermission, hasRole } from '../auth/permissions'

/**
 * Mã quyền lấy đúng từ migration backend `V2__seed_roles_permissions_admin.sql`:
 * CATALOG_READ (xem thương hiệu, loại hàng, sản phẩm) và CATALOG_WRITE (sửa).
 */
export const CATALOG_PERMISSIONS = {
  read: 'CATALOG_READ',
  write: 'CATALOG_WRITE',
} as const

export interface CatalogAccess {
  canView: boolean
  canCreate: boolean
  canUpdate: boolean
  canDelete: boolean
}

/**
 * Ma trận `Phan quyen`: ADMIN X T S H · MANAGER X T S (chỉ còn hai vai trò có tài khoản).
 * Backend chỉ có hai mã READ/WRITE nên quyền XÓA (H) không tách được bằng mã quyền:
 * giao diện chỉ hiện nút xóa cho vai trò ADMIN. Backend vẫn là nơi kiểm tra cuối cùng.
 */
export function getCatalogAccess(user: AuthUser | null): CatalogAccess {
  const canView = hasPermission(user, CATALOG_PERMISSIONS.read)
  const canWrite = hasPermission(user, CATALOG_PERMISSIONS.write)
  return {
    canView,
    canCreate: canWrite,
    canUpdate: canWrite,
    canDelete: canWrite && hasRole(user, 'ADMIN'),
  }
}

/** Loại hàng: chỉ ADMIN được tạo, sửa, xóa (kho gắn kèm); MANAGER chỉ xem. */
export function getCategoryAccess(user: AuthUser | null): CatalogAccess {
  const access = getCatalogAccess(user)
  const isAdmin = hasRole(user, 'ADMIN')
  return { ...access, canCreate: access.canCreate && isAdmin, canUpdate: access.canUpdate && isAdmin }
}
