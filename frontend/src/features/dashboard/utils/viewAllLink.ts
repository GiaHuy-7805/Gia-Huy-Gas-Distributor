import { canAccessRoute, MODULE_ROUTES } from '../../../app/routes'
import type { AuthUser } from '../../auth/types'

/** Liên kết "Xem tất cả" chỉ khi người dùng được vào trang đó (cùng điều kiện với menu và route guard). */
export function viewAllLink(user: AuthUser | null, path: string, label: string): { to: string; label: string } | undefined {
  const route = MODULE_ROUTES.find((item) => item.path === path)
  return route && canAccessRoute(user, route) ? { to: path, label } : undefined
}
