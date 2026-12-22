import { MOCK_STAFF } from '../../../shared/mocks/mockDirectory'
import type { AuthUser } from '../types'

/**
 * Danh tính XEM TRƯỚC cho chế độ mock khi chưa có đăng nhập thật (B1 chưa làm).
 * Đây KHÔNG phải đăng nhập: không có phiên, không token. Quyền phản chiếu seed V2 của backend
 * (V2__initial_data.sql) để thấy đúng phạm vi từng vai trò.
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
  'USER_READ', 'USER_WRITE', 'SETTING_READ', 'SETTING_WRITE', 'STORE_PROFILE_READ', 'STORE_PROFILE_WRITE',
  'SHELL_PRICE_READ', 'SHELL_PRICE_WRITE', 'PRICE_READ', 'PRICE_WRITE', 'CUSTOMER_PRICE_READ', 'CUSTOMER_PRICE_WRITE',
  'CATALOG_READ', 'CATEGORY_WRITE', 'BRAND_WRITE', 'BRAND_DELETE', 'PRODUCT_WRITE', 'PRODUCT_DELETE',
  'CUSTOMER_READ', 'CUSTOMER_WRITE', 'CUSTOMER_DEBT_MODE_WRITE', 'INVENTORY_READ', 'INVENTORY_WRITE', 'SHELL_READ', 'SHELL_WRITE',
  'DELIVERY_PERSON_READ', 'DELIVERY_PERSON_WRITE', 'DELIVERY_ASSIGN', 'ORDER_READ', 'ORDER_WRITE', 'ORDER_CANCEL',
  'PAYMENT_READ', 'PAYMENT_WRITE', 'INVOICE_READ', 'INVOICE_PRINT', 'REPORT_READ', 'AUDIT_READ', 'NOTIFICATION_READ',
] as const

export const PREVIEW_VIEWERS: readonly PreviewViewer[] = [
  make('admin', 'Chủ cửa hàng (ADMIN)', MOCK_STAFF.admin.id, MOCK_STAFF.admin.fullName, 'ADMIN', ADMIN_PERMISSIONS),
  make('manager', 'Quản lý (MANAGER)', MOCK_STAFF.manager.id, MOCK_STAFF.manager.fullName, 'MANAGER', [
    'USER_READ', 'SETTING_READ', 'STORE_PROFILE_READ', 'SHELL_PRICE_READ', 'PRICE_READ',
    'CUSTOMER_PRICE_READ', 'CUSTOMER_PRICE_WRITE', 'CATALOG_READ', 'BRAND_WRITE', 'PRODUCT_WRITE',
    'CUSTOMER_READ', 'CUSTOMER_WRITE', 'INVENTORY_READ', 'INVENTORY_WRITE', 'SHELL_READ', 'SHELL_WRITE',
    'DELIVERY_PERSON_READ', 'DELIVERY_ASSIGN', 'ORDER_READ', 'ORDER_WRITE', 'ORDER_CANCEL',
    'PAYMENT_READ', 'PAYMENT_WRITE', 'INVOICE_READ', 'INVOICE_PRINT', 'REPORT_READ', 'NOTIFICATION_READ',
  ]),
]

export const DEFAULT_PREVIEW_VIEWER_KEY = 'admin'
