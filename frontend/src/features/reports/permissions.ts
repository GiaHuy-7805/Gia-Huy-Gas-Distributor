import { hasPermission } from '../auth/permissions'
import type { AuthUser } from '../auth/types'

/** Chỉ ẩn/hiện trên giao diện; backend kiểm tra quyền thật. REPORT_READ có ở ADMIN, MANAGER (seed V2). */
export interface ReportCapabilities {
  canView: boolean
  /** UC-23: ADMIN, MANAGER xuất báo cáo. */
  canExport: boolean
}

export function getReportCapabilities(user: AuthUser | null): ReportCapabilities {
  const canView = hasPermission(user, 'REPORT_READ')
  return { canView, canExport: canView }
}
