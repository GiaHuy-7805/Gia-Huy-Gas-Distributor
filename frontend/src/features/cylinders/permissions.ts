import { hasPermission, PERMISSIONS } from '../auth/permissions'
import type { AuthUser } from '../auth/types'

/**
 * Chính sách giao diện cho Vỏ bình. Chỉ ADMIN và MANAGER có tài khoản nên không còn phạm vi theo người giao.
 * Chỉ để ẩn/hiện tab và nút. Backend mới là nơi chặn thật.
 */
export const cylinderPolicy = {
  /** Theo dõi vỏ đang mượn. */
  canViewBorrowed: (user: AuthUser | null) => hasPermission(user, PERMISSIONS.shellRead),
  /** Xem dữ liệu cọc vỏ cũ (chỉ xem/xử lý dữ liệu cũ, đơn mới không tạo cọc). */
  canViewDeposits: (user: AuthUser | null) => hasPermission(user, PERMISSIONS.shellRead),
  /** Hoàn cọc dữ liệu cũ: quyền DEPOSIT_REFUND (ADMIN và MANAGER). */
  canRefundDeposit: (user: AuthUser | null) => hasPermission(user, PERMISSIONS.depositRefund),
}
