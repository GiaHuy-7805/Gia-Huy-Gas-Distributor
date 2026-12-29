import { hasAnyRole, hasPermission } from '../auth/permissions'
import type { AuthUser } from '../auth/types'

export interface CustomerCapabilities {
  canView: boolean
  canCreate: boolean
  canEdit: boolean
  canViewPrices: boolean
  canEditAgreedPrices: boolean
  canEditCreditLimit: boolean
  canEditPaymentTerms: boolean
  canChangeStatus: boolean
  canViewOrders: boolean
  canViewDebts: boolean
  canViewShells: boolean
}

export function getCustomerCapabilities(user: AuthUser | null): CustomerCapabilities {
  return {
    canView: hasPermission(user, 'CUSTOMER_READ'),
    canCreate: hasPermission(user, 'CUSTOMER_WRITE'),
    canEdit: hasPermission(user, 'CUSTOMER_WRITE'),
    canViewPrices: hasPermission(user, 'PRICE_READ'),
    canEditAgreedPrices: hasPermission(user, 'PRICE_WRITE'),
    canEditCreditLimit: hasAnyRole(user, ['ADMIN']),
    canEditPaymentTerms: hasPermission(user, 'CUSTOMER_DEBT_MODE_WRITE'),
    canChangeStatus: hasAnyRole(user, ['ADMIN']),
    canViewOrders: hasPermission(user, 'ORDER_READ'),
    canViewDebts: hasPermission(user, 'PAYMENT_READ'),
    canViewShells: hasPermission(user, 'SHELL_READ'),
  }
}
