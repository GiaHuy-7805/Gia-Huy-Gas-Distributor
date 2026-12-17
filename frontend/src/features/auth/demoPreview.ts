import type { AuthUser, Role } from './types'

const ALL_PERMISSIONS = [
  'USER_READ', 'USER_WRITE', 'SETTING_READ', 'SETTING_WRITE', 'PRICE_READ', 'PRICE_WRITE',
  'CATALOG_READ', 'CATALOG_WRITE', 'CUSTOMER_READ', 'CUSTOMER_WRITE', 'INVENTORY_READ', 'INVENTORY_WRITE',
  'SHELL_READ', 'SHELL_WRITE', 'DEPOSIT_REFUND', 'ORDER_READ', 'ORDER_WRITE', 'ORDER_CANCEL',
  'DELIVERY_ASSIGN', 'MY_DELIVERY_READ', 'PAYMENT_READ', 'PAYMENT_WRITE', 'INVOICE_READ', 'INVOICE_PRINT',
  'REPORT_READ', 'AUDIT_READ', 'NOTIFICATION_READ',
] as const

/**
 * Bản sao quyền theo vai trò của migration backend `V2__seed_roles_permissions_admin.sql`.
 * CHỈ dùng cho chế độ xem thử giao diện khi chưa có đăng nhập thật; cần cập nhật nếu seed backend đổi.
 */
const ROLE_PERMISSIONS_SEED: Record<Role, readonly string[]> = {
  ADMIN: ALL_PERMISSIONS,
  MANAGER: [
    'USER_READ', 'PRICE_READ', 'CATALOG_READ', 'CATALOG_WRITE', 'CUSTOMER_READ', 'CUSTOMER_WRITE',
    'INVENTORY_READ', 'INVENTORY_WRITE', 'SHELL_READ', 'SHELL_WRITE', 'DEPOSIT_REFUND',
    'ORDER_READ', 'ORDER_WRITE', 'ORDER_CANCEL', 'DELIVERY_ASSIGN', 'MY_DELIVERY_READ',
    'PAYMENT_READ', 'PAYMENT_WRITE', 'INVOICE_READ', 'INVOICE_PRINT', 'REPORT_READ', 'NOTIFICATION_READ',
  ],
  STAFF: [
    'PRICE_READ', 'CATALOG_READ', 'CUSTOMER_READ', 'CUSTOMER_WRITE', 'INVENTORY_READ',
    'SHELL_READ', 'SHELL_WRITE', 'ORDER_READ', 'ORDER_WRITE', 'DELIVERY_ASSIGN',
    'PAYMENT_READ', 'PAYMENT_WRITE', 'INVOICE_READ', 'INVOICE_PRINT', 'NOTIFICATION_READ',
  ],
  SHIPPER: [
    'CUSTOMER_READ', 'SHELL_READ', 'SHELL_WRITE', 'ORDER_READ', 'MY_DELIVERY_READ',
    'PAYMENT_WRITE', 'INVOICE_READ',
  ],
}

/** Người dùng giả chỉ để xem trước giao diện theo vai trò. KHÔNG phải phiên đăng nhập. */
export function createPreviewUser(role: Role): AuthUser {
  return {
    id: `demo-${role}`,
    username: `demo-${role.toLowerCase()}`,
    fullName: `Xem thử: ${role}`,
    roles: [role],
    permissions: ROLE_PERMISSIONS_SEED[role],
    mustChangePassword: false,
  }
}
