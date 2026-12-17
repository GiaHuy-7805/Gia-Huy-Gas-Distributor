import { hasPermission, hasRole, PERMISSIONS } from '../../auth/permissions'
import type { AuthUser, Role } from '../../auth/types'

export interface ProductCapabilities {
  /** Xem danh sách và chi tiết (ADMIN, MANAGER, STAFF). */
  canView: boolean
  /** Tạo và sửa thông tin sản phẩm, ngừng/mở lại kinh doanh (ADMIN, MANAGER). */
  canEdit: boolean
  /** Đặt giá mới / giá khởi tạo (chỉ ADMIN, mã PRICE_WRITE). */
  canEditPrice: boolean
  /** Đặt mức tồn tối thiểu (BR-22: ADMIN cấu hình). */
  canEditMinStock: boolean
  /** Xóa sản phẩm chưa có giao dịch (ma trận: chỉ ADMIN có quyền H). */
  canDelete: boolean
}

const NONE: ProductCapabilities = { canView: false, canEdit: false, canEditPrice: false, canEditMinStock: false, canDelete: false }

/**
 * Quyền mức giao diện cho module Sản phẩm, theo `docs/01-nghiep-vu/Phan quyen`:
 * Sản phẩm: ADMIN X T S H · MANAGER X T S · STAFF X; Bảng giá: ADMIN X T S · MANAGER, STAFF chỉ X.
 * Có phiên đăng nhập thật thì dùng mã quyền do backend cấp; chưa có thì dùng vai trò xem thử.
 * Chỉ để ẩn/hiện nút — backend là nơi thực thi.
 */
export function getProductCapabilities(user: AuthUser | null, role: Role | null): ProductCapabilities {
  if (user) {
    return {
      canView: hasPermission(user, PERMISSIONS.catalogRead),
      canEdit: hasPermission(user, PERMISSIONS.catalogWrite),
      canEditPrice: hasPermission(user, PERMISSIONS.priceWrite),
      canEditMinStock: hasPermission(user, PERMISSIONS.settingWrite),
      canDelete: hasRole(user, 'ADMIN'),
    }
  }
  switch (role) {
    case 'ADMIN': return { canView: true, canEdit: true, canEditPrice: true, canEditMinStock: true, canDelete: true }
    case 'MANAGER': return { ...NONE, canView: true, canEdit: true }
    case 'STAFF': return { ...NONE, canView: true }
    default: return NONE
  }
}

/** Xóa chỉ khi có quyền VÀ sản phẩm chưa có giao dịch; còn lại ưu tiên ngừng kinh doanh để giữ lịch sử. */
export function canDeleteProduct(capabilities: ProductCapabilities, hasTransactions: boolean): boolean {
  return capabilities.canDelete && !hasTransactions
}
