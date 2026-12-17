import { hasAnyRole, hasPermission } from '../auth/permissions'
import type { AuthUser } from '../auth/types'

/**
 * Chỉ ẩn/hiện trên giao diện; backend kiểm tra quyền thật. Mã quyền theo seed V2:
 * PAYMENT_READ (ADMIN, MANAGER, STAFF), PAYMENT_WRITE (thêm SHIPPER), MY_DELIVERY_READ (SHIPPER).
 */
export interface DebtCapabilities {
  /** Xem công nợ toàn cửa hàng: KPI, danh sách, nhắc nợ (BR-14: ADMIN, MANAGER, STAFF). */
  canViewAll: boolean
  /** Ghi nhận thanh toán (UC-12, UC-16, UC-17). */
  canCollect: boolean
  /** SHIPPER: chỉ thu tiền đơn giao cho mình, không xem công nợ toàn cửa hàng. */
  isShipperScope: boolean
}

export function getDebtCapabilities(user: AuthUser | null): DebtCapabilities {
  const canViewAll = hasPermission(user, 'PAYMENT_READ')
  const canCollect = hasPermission(user, 'PAYMENT_WRITE')
  const isShipperScope = !canViewAll && canCollect && hasPermission(user, 'MY_DELIVERY_READ') && hasAnyRole(user, ['SHIPPER'])
  return { canViewAll, canCollect, isShipperScope }
}
