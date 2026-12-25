import type { AuthUser } from '../auth/types'
import { hasPermission } from '../auth/permissions'

export type CatalogResource = 'categories' | 'brands'

export const CATALOG_PERMISSIONS = {
  read: 'CATALOG_READ',
  categoryWrite: 'CATEGORY_WRITE',
  brandWrite: 'BRAND_WRITE',
  brandDelete: 'BRAND_DELETE',
} as const

export interface CatalogAccess {
  canView: boolean
  canCreate: boolean
  canUpdate: boolean
  canDelete: boolean
}

/** Loại hàng chỉ ADMIN được cấu hình; MANAGER được tạo/sửa thương hiệu nhưng không xóa. */
export function getCatalogAccess(user: AuthUser | null, resource: CatalogResource): CatalogAccess {
  const canView = hasPermission(user, CATALOG_PERMISSIONS.read)
  if (resource === 'categories') {
    const canWrite = hasPermission(user, CATALOG_PERMISSIONS.categoryWrite)
    return { canView, canCreate: canWrite, canUpdate: canWrite, canDelete: canWrite }
  }
  const canWrite = hasPermission(user, CATALOG_PERMISSIONS.brandWrite)
  return {
    canView,
    canCreate: canWrite,
    canUpdate: canWrite,
    canDelete: hasPermission(user, CATALOG_PERMISSIONS.brandDelete),
  }
}
