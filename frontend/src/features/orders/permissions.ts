import { hasPermission, PERMISSIONS } from '../auth/permissions'
import type { AuthUser } from '../auth/types'
import type { OrderStatus } from './types'

/**
 * Chính sách giao diện cho Đơn hàng. Hệ thống chỉ còn ADMIN (chủ cửa hàng) và MANAGER (quản lý) đăng nhập; người giao hàng
 * là danh sách tên (DeliveryPerson) không có tài khoản nên không có phạm vi "đơn của tôi".
 * Chỉ để ẩn/hiện nút cho gọn. Backend mới là nơi chặn thật.
 */
const isManagerOrOwner = (user: AuthUser | null) => user?.roles.some((role) => role === 'ADMIN' || role === 'MANAGER') ?? false

export const orderPolicy = {
  canView: (user: AuthUser | null) => isManagerOrOwner(user) && hasPermission(user, PERMISSIONS.orderRead),
  canCreate: (user: AuthUser | null) => isManagerOrOwner(user) && hasPermission(user, PERMISSIONS.orderWrite),
  /** Hoàn thành đơn đang ở trạng thái nháp (tiền và vỏ phải được xác nhận đủ trước). */
  canComplete: (user: AuthUser | null, status: OrderStatus) => status === 'NHAP' && isManagerOrOwner(user) && hasPermission(user, PERMISSIONS.orderWrite),
  /** Gán người giao, xác nhận vỏ và tiền sau khi giao: chỉ chủ cửa hàng và quản lý. */
  canManageFulfillment: isManagerOrOwner,
  /** UC-19, BR-18: chỉ ADMIN/MANAGER (quyền ORDER_CANCEL) và chỉ khi đơn chưa hủy. */
  canCancel: (user: AuthUser | null, status: OrderStatus) => status !== 'HUY' && isManagerOrOwner(user) && hasPermission(user, PERMISSIONS.orderCancel),
  canViewPayments: (user: AuthUser | null) => isManagerOrOwner(user) && hasPermission(user, PERMISSIONS.paymentRead),
  canViewInvoice: (user: AuthUser | null) => isManagerOrOwner(user) && hasPermission(user, PERMISSIONS.invoiceRead),
}
