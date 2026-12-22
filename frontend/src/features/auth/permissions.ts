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
 * Mã quyền do backend cấp (nguồn: backend/src/main/resources/db/migration/V2__initial_data.sql).
 * Chỉ khai báo mã đã có trong seed; thêm mã mới khi backend thêm, không tự đặt tên.
 */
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
  /** Có ít nhất một trong các vai trò này (nếu khai báo). */
  roles?: readonly Role[]
  /** Và có ít nhất một trong các mã quyền này (nếu khai báo). */
  permissions?: readonly string[]
}

export function can(user: AuthUser | null, { roles, permissions }: AccessRule): boolean {
  if (!user) return false
  return (!roles || hasAnyRole(user, roles)) && (!permissions || hasAnyPermission(user, permissions))
}

/**
 * @deprecated Không còn tài khoản SHIPPER: người giao hàng chỉ là tên trong danh sách (`DeliveryPerson`), không đăng nhập.
 * Luôn trả `false`. Giữ tạm để Cylinders/Debts/Dashboard/Notifications còn biên dịch; Task 03/04 xóa call site, Task 05 xóa hàm.
 */
export function isOwnDeliveryScope(_user: AuthUser | null): boolean {
  return false
}

/** `true` nếu mã vai trò (chuỗi từ backend hoặc phiên cũ) là vai trò còn được hỗ trợ (ADMIN/MANAGER). */
export function isSupportedRole(code: string): code is Role {
  return (ROLES as readonly string[]).includes(code)
}

/**
 * Chuẩn hóa người dùng nhận từ backend/phiên cũ: bỏ mã vai trò không còn hỗ trợ (STAFF/SHIPPER...).
 * Không còn vai trò hợp lệ nào thì trả `null` — người gọi phải buộc đăng nhập lại, tuyệt đối không nâng quyền.
 */
export function toSupportedUser(user: AuthUser): AuthUser | null {
  const roles = user.roles.filter(isSupportedRole)
  return roles.length > 0 ? { ...user, roles } : null
}

/** Vai trò cao nhất của người dùng (ADMIN > MANAGER); `null` nếu chưa đăng nhập hoặc không có vai trò hợp lệ. */
export function getPrimaryRole(user: AuthUser | null): Role | null {
  if (!user) return null
  const owned: readonly string[] = user.roles
  return ROLES.find((role) => owned.includes(role)) ?? null
}
