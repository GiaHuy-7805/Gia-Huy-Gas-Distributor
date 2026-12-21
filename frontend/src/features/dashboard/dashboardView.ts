import { can, type AccessRule } from '../auth/permissions'
import type { AuthUser } from '../auth/types'

/**
 * Quyền cần có để xem Dashboard (mã permission theo migration V2): chỉ có MỘT dashboard quản lý, dùng chung cho ADMIN và MANAGER.
 * Dùng chung cho giao diện và mock; backend thật phải tự kiểm tra tương đương.
 */
export const DASHBOARD_ACCESS: AccessRule = { permissions: ['REPORT_READ'] }

export const DASHBOARD_TITLE = 'Tổng quan hôm nay'

export function canViewDashboard(user: AuthUser | null): boolean {
  return can(user, DASHBOARD_ACCESS)
}

export function hasDashboardPermission(permissions: readonly string[]): boolean {
  return (DASHBOARD_ACCESS.permissions ?? []).some((code) => permissions.includes(code))
}
