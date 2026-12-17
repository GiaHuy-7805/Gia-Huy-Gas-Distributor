import { hasAnyRole, hasPermission } from '../auth/permissions'
import type { AuthUser } from '../auth/types'

/**
 * Nơi duy nhất quyết định người dùng được làm gì trong module Khách hàng (chỉ để ẩn/hiện chức năng;
 * backend mới kiểm tra thật). Mã quyền lấy từ seed backend (V2); phần không có mã riêng dùng vai trò
 * theo docs/01-nghiep-vu/Phan quyen mục 3 và Business rules.
 */
export interface CustomerCapabilities {
  canView: boolean
  canCreate: boolean
  canEdit: boolean
  /** Xem giá thỏa thuận và lịch sử (PRICE_READ). */
  canViewPrices: boolean
  /** Thêm/kết thúc giá thỏa thuận (PRICE_WRITE; chỉ ADMIN theo seed và BR-25). */
  canEditAgreedPrices: boolean
  /** Bật/tắt cho nợ và hạn mức nợ: chỉ ADMIN (BR-10, Phan quyen mục 3). */
  canEditCreditLimit: boolean
  /** Kỳ thu nợ LE, số ngày thanh toán đơn QUAN: ADMIN, MANAGER chỉnh (BR-11). Số ngày theo đơn QUAN: giả định cùng quyền. */
  canEditPaymentTerms: boolean
  /** Ngừng/mở lại giao dịch: ADMIN (có quyền H với Khách hàng). */
  canChangeStatus: boolean
  canViewOrders: boolean
  canViewDebts: boolean
  canViewShells: boolean
}

export function getCustomerCapabilities(user: AuthUser | null): CustomerCapabilities {
  return {
    canView: hasPermission(user, 'CUSTOMER_READ'),
    canCreate: hasPermission(user, 'CUSTOMER_WRITE'),
    canEdit: hasPermission(user, 'CUSTOMER_WRITE'),
    canViewPrices: hasPermission(user, 'PRICE_READ'),
    canEditAgreedPrices: hasPermission(user, 'PRICE_WRITE'),
    canEditCreditLimit: hasAnyRole(user, ['ADMIN']),
    canEditPaymentTerms: hasAnyRole(user, ['ADMIN', 'MANAGER']),
    canChangeStatus: hasAnyRole(user, ['ADMIN']),
    canViewOrders: hasPermission(user, 'ORDER_READ'),
    canViewDebts: hasPermission(user, 'PAYMENT_READ'),
    canViewShells: hasPermission(user, 'SHELL_READ'),
  }
}
