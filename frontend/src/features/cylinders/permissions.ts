import { hasPermission, hasRole, isOwnDeliveryScope, PERMISSIONS } from '../auth/permissions'
import type { AuthUser } from '../auth/types'

/**
 * Chính sách giao diện cho Vỏ bình (ma trận: docs/01-nghiep-vu/Phan quyen; mã quyền: seed V2).
 * Chỉ để ẩn/hiện tab và nút. Backend mới là nơi chặn thật.
 */
export const cylinderPolicy = {
  isOwnDeliveryScope,
  /** Theo dõi vỏ đang mượn: cả bốn vai trò; SHIPPER chỉ phần thuộc đơn được giao cho mình. */
  canViewBorrowed: (user: AuthUser | null) => hasPermission(user, PERMISSIONS.shellRead),
  canRecordReturn: (user: AuthUser | null) => hasPermission(user, PERMISSIONS.shellWrite),
  /** SHIPPER không có quyền ở mục hoàn cọc nên không thấy danh sách cọc. */
  canViewDeposits: (user: AuthUser | null) => hasPermission(user, PERMISSIONS.shellRead) && !isOwnDeliveryScope(user),
  /** UC-24, BR-05b: chỉ ADMIN và MANAGER (quyền DEPOSIT_REFUND). */
  canRefundDeposit: (user: AuthUser | null) => hasPermission(user, PERMISSIONS.depositRefund),
  canViewStatuses: (user: AuthUser | null) => hasPermission(user, PERMISSIONS.shellRead) && !isOwnDeliveryScope(user),
  /** Ma trận: chỉ ADMIN sửa danh mục trạng thái vỏ. Seed chưa có mã quyền riêng nên xét theo vai trò. */
  canManageStatuses: (user: AuthUser | null) => hasRole(user, 'ADMIN'),
}
