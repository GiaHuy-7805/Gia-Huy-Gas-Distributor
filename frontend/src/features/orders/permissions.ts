import { hasAnyPermission, hasPermission, isOwnDeliveryScope, PERMISSIONS } from '../auth/permissions'
import type { AuthUser } from '../auth/types'
import type { OrderStatus } from './types'

/**
 * Chính sách giao diện cho Đơn hàng (ma trận: docs/01-nghiep-vu/Phan quyen; mã quyền: seed V2).
 * Chỉ để ẩn/hiện nút cho gọn. Backend mới là nơi chặn thật.
 */
export const orderPolicy = {
  canView: (user: AuthUser | null) => hasAnyPermission(user, [PERMISSIONS.orderRead, PERMISSIONS.myDeliveryRead]),
  canCreate: (user: AuthUser | null) => hasPermission(user, PERMISSIONS.orderWrite),
  /** Hoàn thành đơn đang ở trạng thái nháp (tiền và vỏ phải được xác nhận trước). */
  canComplete: (user: AuthUser | null, status: OrderStatus) => status === 'NHAP' && hasPermission(user, PERMISSIONS.orderWrite),
  /** Gán người giao, xác nhận vỏ và tiền sau khi giao: chỉ chủ cửa hàng và quản lý. */
  canManageFulfillment: (user: AuthUser | null) => user?.roles.some((role) => role === 'ADMIN' || role === 'MANAGER') ?? false,
  /** UC-19, BR-18: chỉ ADMIN/MANAGER (quyền ORDER_CANCEL) và chỉ khi đơn chưa hủy. */
  canCancel: (user: AuthUser | null, status: OrderStatus) => status !== 'HUY' && hasPermission(user, PERMISSIONS.orderCancel),
  /** SHIPPER có PAYMENT_WRITE (thu tiền khi giao) nhưng không có PAYMENT_READ; vẫn cần thấy số tiền phải thu của đơn mình. */
  canViewPayments: (user: AuthUser | null) => hasAnyPermission(user, [PERMISSIONS.paymentRead, PERMISSIONS.paymentWrite]),
  canViewInvoice: (user: AuthUser | null) => hasPermission(user, PERMISSIONS.invoiceRead),
  /** SHIPPER thuần: chỉ đơn được giao cho mình (BR-16); không cần lọc theo người giao. */
  isOwnDeliveryScope,
}