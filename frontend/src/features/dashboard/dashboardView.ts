import { can, type AccessRule } from '../auth/permissions'
import type { AuthUser } from '../auth/types'

export const DASHBOARD_ACCESS: AccessRule = { permissions: ['REPORT_READ'] }

export const DASHBOARD_TITLE = 'Tổng quan hôm nay'

export function canViewDashboard(user: AuthUser | null): boolean {
  return can(user, DASHBOARD_ACCESS)
}

export function hasDashboardPermission(permissions: readonly string[]): boolean {
  return (DASHBOARD_ACCESS.permissions ?? []).some((code) => permissions.includes(code))
}
