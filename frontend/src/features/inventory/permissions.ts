import { env } from '../../shared/config/env'
import { hasPermission } from '../auth/permissions'
import type { AuthUser } from '../auth/types'

export const INVENTORY_PERMISSIONS = {
  read: 'INVENTORY_READ',
  write: 'INVENTORY_WRITE',
} as const

export function canWriteInventory(user: AuthUser | null): boolean {
  if (!env.enforceRouteGuard) return true
  return hasPermission(user, INVENTORY_PERMISSIONS.write)
}
