import { MOCK_STAFF } from '../../../shared/mocks/mockDirectory'
import type { AuthUser } from '../types'

/**
 * Danh tính XEM TRƯỚC cho chế độ mock khi chưa có đăng nhập thật (B1 chưa làm).
 * Đây KHÔNG phải đăng nhập: không có phiên, không token. Quyền phản chiếu seed V2 của backend
 * (V2__seed_roles_permissions_admin.sql) để thấy đúng phạm vi từng vai trò.
 */
export interface PreviewViewer {
  key: string
  label: string
  user: AuthUser
}

const make = (key: string, label: string, id: string, fullName: string, role: string, permissions: readonly string[]): PreviewViewer => ({
  key,
  label,
  user: { id, username: key, fullName, roles: [role], permissions, mustChangePassword: false },
})

const ADMIN_PERMISSIONS = [
  'USER_READ', 'USER_WRITE', 'SETTING_READ', 'SETTING_WRITE', 'PRICE_READ', 'PRICE_WRITE', 'CATALOG_READ', 'CATALOG_WRITE',
  'CUSTOMER_READ', 'CUSTOMER_WRITE', 'INVENTORY_READ', 'INVENTORY_WRITE', 'SHELL_READ', 'SHELL_WRITE', 'DEPOSIT_REFUND',
  'ORDER_READ', 'ORDER_WRITE', 'ORDER_CANCEL', 'DELIVERY_ASSIGN', 'MY_DELIVERY_READ', 'PAYMENT_READ', 'PAYMENT_WRITE',
  'INVOICE_READ', 'INVOICE_PRINT', 'REPORT_READ', 'AUDIT_READ', 'NOTIFICATION_READ',
] as const

export const PREVIEW_VIEWERS: readonly PreviewViewer[] = [
  make('admin', 'Chủ cửa hàng (ADMIN)', MOCK_STAFF.admin.id, MOCK_STAFF.admin.fullName, 'ADMIN', ADMIN_PERMISSIONS),
  make('manager', 'Quản lý (MANAGER)', MOCK_STAFF.manager.id, MOCK_STAFF.manager.fullName, 'MANAGER', [
    'USER_READ', 'PRICE_READ', 'CATALOG_READ', 'CATALOG_WRITE', 'CUSTOMER_READ', 'CUSTOMER_WRITE', 'INVENTORY_READ', 'INVENTORY_WRITE',
    'SHELL_READ', 'SHELL_WRITE', 'DEPOSIT_REFUND', 'ORDER_READ', 'ORDER_WRITE', 'ORDER_CANCEL', 'DELIVERY_ASSIGN', 'MY_DELIVERY_READ',
    'PAYMENT_READ', 'PAYMENT_WRITE', 'INVOICE_READ', 'INVOICE_PRINT', 'REPORT_READ', 'NOTIFICATION_READ',
  ]),
  make('staff', 'Nhân viên bán hàng (STAFF)', MOCK_STAFF.staff1.id, MOCK_STAFF.staff1.fullName, 'STAFF', [
    'PRICE_READ', 'CATALOG_READ', 'CUSTOMER_READ', 'CUSTOMER_WRITE', 'INVENTORY_READ', 'SHELL_READ', 'SHELL_WRITE',
    'ORDER_READ', 'ORDER_WRITE', 'DELIVERY_ASSIGN', 'PAYMENT_READ', 'PAYMENT_WRITE', 'INVOICE_READ', 'INVOICE_PRINT', 'NOTIFICATION_READ',
  ]),
  make('shipper', 'Nhân viên giao hàng (SHIPPER)', MOCK_STAFF.shipper1.id, MOCK_STAFF.shipper1.fullName, 'SHIPPER', [
    'CUSTOMER_READ', 'SHELL_READ', 'SHELL_WRITE', 'ORDER_READ', 'MY_DELIVERY_READ', 'PAYMENT_WRITE', 'INVOICE_READ',
  ]),
]

export const DEFAULT_PREVIEW_VIEWER_KEY = 'admin'
