import { Plus, Warehouse, type LucideIcon } from 'lucide-react'
import { can, type AccessRule } from '../auth/permissions'
import type { AuthUser } from '../auth/types'
import { ROUTE_PATHS } from '../../shared/config/paths'

export interface QuickAction {
  id: string
  label: string
  to: string
  icon: LucideIcon
  variant: 'default' | 'outline'
  /** Chỉ hiện khi người dùng có quyền (ẩn giao diện, không thay thế kiểm tra ở backend). */
  access: AccessRule
}

/** Nguồn duy nhất cho nút thao tác nhanh ở đầu Trang chủ (WF-03). */
export const QUICK_ACTIONS: readonly QuickAction[] = [
  { id: 'new-order', label: 'Tạo đơn mới', to: ROUTE_PATHS.orderCreate, icon: Plus, variant: 'default', access: { permissions: ['ORDER_WRITE'] } },
  { id: 'stock-in', label: 'Nhập kho', to: ROUTE_PATHS.inventory, icon: Warehouse, variant: 'outline', access: { permissions: ['INVENTORY_WRITE'] } },
]

/** Các thao tác nhanh người dùng được phép thấy (cùng `can()` với menu và route guard). */
export function getVisibleQuickActions(user: AuthUser | null): QuickAction[] {
  return QUICK_ACTIONS.filter((action) => can(user, action.access))
}
