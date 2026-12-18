import { hasPermission } from '../auth/permissions'
import type { AuthUser } from '../auth/types'

/**
 * Chỉ ẩn/hiện trên giao diện; backend kiểm tra quyền thật. Mã quyền theo seed V2:
 * PAYMENT_READ và PAYMENT_WRITE (ADMIN, MANAGER). Chỉ còn ADMIN/MANAGER có tài khoản; người giao hàng không đăng nhập
 * nên không có phạm vi "đơn của tôi".
 */
export interface DebtCapabilities {
  /** Xem công nợ toàn cửa hàng: KPI, danh sách, nhắc nợ (ADMIN, MANAGER). */
  canViewAll: boolean
  /** Ghi nhận thanh toán (UC-12, UC-16, UC-17). */
  canCollect: boolean
}

export function getDebtCapabilities(user: AuthUser | null): DebtCapabilities {
  return { canViewAll: hasPermission(user, 'PAYMENT_READ'), canCollect: hasPermission(user, 'PAYMENT_WRITE') }
}
