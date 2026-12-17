import { ROLES, type AuthUser, type Role } from './types'

/**
 * Helper kiểm tra quyền phía giao diện để ẩn/hiện menu và chặn route cho gọn.
 * Backend mới là nơi thực thi bảo mật; các hàm này KHÔNG thay thế kiểm tra ở server.
 */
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

/**
 * Mã quyền do backend cấp (nguồn: backend/src/main/resources/db/migration/V2__seed_roles_permissions_admin.sql).
 * Chỉ khai báo mã đã có trong seed; thêm mã mới khi backend thêm, không tự đặt tên.
 */
export const PERMISSIONS = {
  orderRead: 'ORDER_READ',
  myDeliveryRead: 'MY_DELIVERY_READ',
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
  catalogWrite: 'CATALOG_WRITE',
  shellRead: 'SHELL_READ',
  shellWrite: 'SHELL_WRITE',
  depositRefund: 'DEPOSIT_REFUND',
  settingWrite: 'SETTING_WRITE',
} as const

export interface AccessRule {
  /** Có ít nhất một trong các vai trò này (nếu khai báo). */
  roles?: readonly Role[]
  /** Và có ít nhất một trong các mã quyền này (nếu khai báo). */
  permissions?: readonly string[]
}

export function can(user: AuthUser | null, { roles, permissions }: AccessRule): boolean {
  if (!user) return false
  return (!roles || hasAnyRole(user, roles)) && (!permissions || hasAnyPermission(user, permissions))
}

/** SHIPPER thuần (không kiêm vai trò khác): chỉ thấy dữ liệu của đơn được giao cho mình (BR-16). */
export function isOwnDeliveryScope(user: AuthUser | null): boolean {
  return hasRole(user, 'SHIPPER') && !hasAnyRole(user, ['ADMIN', 'MANAGER', 'STAFF'])
}

/** Vai trò cao nhất của người dùng (ADMIN > MANAGER > STAFF > SHIPPER); `null` nếu chưa đăng nhập. */
export function getPrimaryRole(user: AuthUser | null): Role | null {
  if (!user) return null
  const owned: readonly string[] = user.roles
  return ROLES.find((role) => owned.includes(role)) ?? null
}
