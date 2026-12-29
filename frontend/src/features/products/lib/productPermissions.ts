import { hasPermission, hasRole, PERMISSIONS } from '../../auth/permissions'
import type { AuthUser, Role } from '../../auth/types'

export interface ProductCapabilities {
  canView: boolean
  canEdit: boolean
  canEditPrice: boolean
  canEditMinStock: boolean
  canDelete: boolean
}

const NONE: ProductCapabilities = { canView: false, canEdit: false, canEditPrice: false, canEditMinStock: false, canDelete: false }

export function getProductCapabilities(user: AuthUser | null, role: Role | null): ProductCapabilities {
  if (user) {
    return {
      canView: hasPermission(user, PERMISSIONS.catalogRead),
      canEdit: hasPermission(user, PERMISSIONS.productWrite),
      canEditPrice: hasPermission(user, PERMISSIONS.priceWrite),
      canEditMinStock: hasPermission(user, PERMISSIONS.settingWrite),
      canDelete: hasRole(user, 'ADMIN'),
    }
  }
  switch (role) {
    case 'ADMIN': return { canView: true, canEdit: true, canEditPrice: true, canEditMinStock: true, canDelete: true }
    case 'MANAGER': return { ...NONE, canView: true, canEdit: true }
    default: return NONE
  }
}

export function canDeleteProduct(capabilities: ProductCapabilities, hasTransactions: boolean): boolean {
  return capabilities.canDelete && !hasTransactions
}
