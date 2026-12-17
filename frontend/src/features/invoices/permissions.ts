import { hasPermission, isOwnDeliveryScope, PERMISSIONS } from '../auth/permissions'
import type { AuthUser } from '../auth/types'

/**
 * Chính sách giao diện cho Hóa đơn (ma trận "Hóa đơn, in": ADMIN/MANAGER/STAFF xem + in, SHIPPER chỉ xem phần của mình).
 * Hóa đơn đã phát hành không có thao tác sửa nên không có `canEdit` (BR-20). Backend mới là nơi chặn thật.
 */
export const invoicePolicy = {
  canView: (user: AuthUser | null) => hasPermission(user, PERMISSIONS.invoiceRead),
  canPrint: (user: AuthUser | null) => hasPermission(user, PERMISSIONS.invoicePrint),
  isOwnDeliveryScope,
}
