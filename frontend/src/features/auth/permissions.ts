import { ROLES, type AuthUser, type Role } from './types'

export function hasAnyRole(user: AuthUser | null, allowed: readonly Role[]): boolean {
  if (!user) return false
  const allowedCodes: readonly string[] = allowed
  return user.roles.some((role) => allowedCodes.includes(role))
}

export function hasRole(user: AuthUser | null, role: Role): boolean {
  return hasAnyRole(user, [role])
}

export function hasPermission(user: AuthUser | null, permissionCode: string): boolean {
  return user?.permissions.includes(permissionCode) ?? false
}

export function hasAnyPermission(user: AuthUser | null, permissionCodes: readonly string[]): boolean {
  return permissionCodes.some((code) => hasPermission(user, code))
}

export const PERMISSIONS = {
  orderRead: 'ORDER_READ',
  orderWrite: 'ORDER_WRITE',
  orderCancel: 'ORDER_CANCEL',
  paymentRead: 'PAYMENT_READ',
  paymentWrite: 'PAYMENT_WRITE',
  deliveryAssign: 'DELIVERY_ASSIGN',
  invoiceRead: 'INVOICE_READ',
  invoicePrint: 'INVOICE_PRINT',
  priceWrite: 'PRICE_WRITE',
  priceRead: 'PRICE_READ',
  catalogRead: 'CATALOG_READ',
  categoryWrite: 'CATEGORY_WRITE',
  brandWrite: 'BRAND_WRITE',
  brandDelete: 'BRAND_DELETE',
  productWrite: 'PRODUCT_WRITE',
  productDelete: 'PRODUCT_DELETE',
  customerDebtModeWrite: 'CUSTOMER_DEBT_MODE_WRITE',
  shellRead: 'SHELL_READ',
  shellWrite: 'SHELL_WRITE',
  settingWrite: 'SETTING_WRITE',
} as const

export interface AccessRule {
  roles?: readonly Role[]
  permissions?: readonly string[]
}

export function can(user: AuthUser | null, { roles, permissions }: AccessRule): boolean {
  if (!user) return false
  return (!roles || hasAnyRole(user, roles)) && (!permissions || hasAnyPermission(user, permissions))
}

export function isOwnDeliveryScope(_user: AuthUser | null): boolean {
  return false
}

export function isSupportedRole(code: string): code is Role {
  return (ROLES as readonly string[]).includes(code)
}

export function toSupportedUser(user: AuthUser): AuthUser | null {
  const roles = user.roles.filter(isSupportedRole)
  return roles.length > 0 ? { ...user, roles } : null
}

export function getPrimaryRole(user: AuthUser | null): Role | null {
  if (!user) return null
  const owned: readonly string[] = user.roles
  return ROLES.find((role) => owned.includes(role)) ?? null
}
