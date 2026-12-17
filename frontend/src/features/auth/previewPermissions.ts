import type { Role } from './types'

/**
 * Bản sao tay của seed quyền backend (`backend/src/main/resources/db/migration/V2__seed_roles_permissions_admin.sql`)
 * để giao diện xem trước hoạt động giống vai trò thật. Khi có đăng nhập thật, quyền lấy từ `/api/auth/me`
 * và tệp này không còn được dùng. Nếu migration đổi quyền, cập nhật lại tại đây.
 */
export const ALL_PERMISSION_CODES: readonly string[] = [
  'USER_READ', 'USER_WRITE', 'SETTING_READ', 'SETTING_WRITE', 'PRICE_READ', 'PRICE_WRITE',
  'CATALOG_READ', 'CATALOG_WRITE', 'CUSTOMER_READ', 'CUSTOMER_WRITE', 'INVENTORY_READ', 'INVENTORY_WRITE',
  'SHELL_READ', 'SHELL_WRITE', 'DEPOSIT_REFUND', 'ORDER_READ', 'ORDER_WRITE', 'ORDER_CANCEL',
  'DELIVERY_ASSIGN', 'MY_DELIVERY_READ', 'PAYMENT_READ', 'PAYMENT_WRITE', 'INVOICE_READ', 'INVOICE_PRINT',
  'REPORT_READ', 'AUDIT_READ', 'NOTIFICATION_READ',
]

export const ROLE_PERMISSION_CODES: Record<Exclude<Role, 'ADMIN'>, readonly string[]> = {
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
  SHIPPER: ['CUSTOMER_READ', 'SHELL_READ', 'SHELL_WRITE', 'ORDER_READ', 'MY_DELIVERY_READ', 'PAYMENT_WRITE', 'INVOICE_READ'],
}
