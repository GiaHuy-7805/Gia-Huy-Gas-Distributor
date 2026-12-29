import { hasPermission } from '../auth/permissions'
import type { AuthUser } from '../auth/types'

export interface ReportCapabilities {
  canView: boolean
  canExport: boolean
}

export function getReportCapabilities(user: AuthUser | null): ReportCapabilities {
  const canView = hasPermission(user, 'REPORT_READ')
  return { canView, canExport: canView }
}
