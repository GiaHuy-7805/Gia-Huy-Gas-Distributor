import { can, type AccessRule } from '../auth/permissions'
import type { AuthUser } from '../auth/types'
import type { DashboardView } from './types'

/**
 * Quyền cần có để xem từng dashboard (mã permission theo migration V2). Dùng chung cho giao diện và mock;
 * backend thật phải tự kiểm tra tương đương và tự suy ra phạm vi dữ liệu từ token, không tin tham số `view`.
 */
export const DASHBOARD_ACCESS: Record<DashboardView, AccessRule> = {
  management: { permissions: ['REPORT_READ'] },
  staff: { permissions: ['ORDER_WRITE'] },
  shipper: { permissions: ['MY_DELIVERY_READ'] },
}

/** Thứ tự ưu tiên: người có quyền báo cáo luôn thấy bản quản lý (ADMIN, MANAGER). */
const VIEW_ORDER: readonly DashboardView[] = ['management', 'staff', 'shipper']

export function getDashboardView(user: AuthUser | null): DashboardView | null {
  return VIEW_ORDER.find((view) => can(user, DASHBOARD_ACCESS[view])) ?? null
}

export function canViewDashboard(view: DashboardView, permissions: readonly string[]): boolean {
  const required = DASHBOARD_ACCESS[view].permissions ?? []
  return required.some((code) => permissions.includes(code))
}

export const DASHBOARD_TITLES: Record<DashboardView, string> = {
  management: 'Tổng quan hôm nay',
  staff: 'Việc hôm nay',
  shipper: 'Đơn giao hôm nay',
}
