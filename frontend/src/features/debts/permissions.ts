import { hasPermission } from '../auth/permissions'
import type { AuthUser } from '../auth/types'

export interface DebtCapabilities {
  canViewAll: boolean
  canCollect: boolean
}

export function getDebtCapabilities(user: AuthUser | null): DebtCapabilities {
  return { canViewAll: hasPermission(user, 'PAYMENT_READ'), canCollect: hasPermission(user, 'PAYMENT_WRITE') }
}
