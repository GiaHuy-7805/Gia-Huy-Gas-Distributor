import { canAccessRoute, MODULE_ROUTES } from '../../../app/routes'
import type { AuthUser } from '../../auth/types'

export function viewAllLink(user: AuthUser | null, path: string, label: string): { to: string; label: string } | undefined {
  const route = MODULE_ROUTES.find((item) => item.path === path)
  return route && canAccessRoute(user, route) ? { to: path, label } : undefined
}
