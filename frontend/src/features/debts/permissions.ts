import { hasPermission } from '../auth/permissions'
import type { AuthUser } from '../auth/types'

/**
 * Chỉ ẩn/hiện trên giao diện; backend kiểm tra quyền thật. Mã quyền theo seed V2:
 * PAYMENT_READ và PAYMENT_WRITE (ADMIN, MANAGER). Không còn tài khoản SHIPPER/STAFF.
 */
export interface DebtCapabilities {
  /** Xem công nợ toàn cửa hàng: KPI, danh sách, nhắc nợ (ADMIN, MANAGER). */
  canViewAll: boolean
  /** Ghi nhận thanh toán (UC-12, UC-16, UC-17). */
  canCollect: boolean
  /** @deprecated Không còn tài khoản SHIPPER; luôn `false`. Giữ tạm để DebtsPage còn biên dịch, Task 04 xóa call site. */
  isShipperScope: boolean
}

export function getDebtCapabilities(user: AuthUser | null): DebtCapabilities {
  const canViewAll = hasPermission(user, 'PAYMENT_READ')
  const canCollect = hasPermission(user, 'PAYMENT_WRITE')
  return { canViewAll, canCollect, isShipperScope: false }
}
