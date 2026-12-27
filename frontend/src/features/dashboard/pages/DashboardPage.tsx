import { Calendar } from 'lucide-react'
import { useState } from 'react'
import { PageHeader } from '../../../shared/components/PageHeader'
import { formatDate } from '../../../shared/utils/format'
import { useAuth } from '../../auth/useAuth'
import { DashboardError, NoDashboardAccess } from '../components/DashboardStates'
import { DASHBOARD_TITLE, canViewDashboard } from '../dashboardView'
import { useDashboard } from '../hooks/useDashboard'
import { ManagementView } from '../views/ManagementView'

/**
 * WF-03 · Trang chủ, dựng bên trong App Layout. Chỉ có MỘT bản (quản lý) dùng chung cho ADMIN và MANAGER, quyền `REPORT_READ`.
 * Không còn bản riêng cho nhân viên hay người giao hàng (họ không có tài khoản).
 */
export function DashboardPage() {
  const { user } = useAuth()
  const allowed = canViewDashboard(user)
  const { state, reload } = useDashboard(allowed)
  const [todayText] = useState(() => formatDate(new Date()))

  if (!allowed) {
    return (
      <>
        <PageHeader title="Trang chủ" {...(user ? { description: `Xin chào, ${user.fullName}.` } : {})} />
        <NoDashboardAccess />
      </>
    )
  }

  const data = state.status === 'ready' ? state.data : null

  return (
    <>
      <PageHeader
        title={DASHBOARD_TITLE}
        description={user?.fullName ? `Xin chào, ${user.fullName}.` : undefined}
        actions={
          <div className="inline-flex items-center gap-2 rounded-xl border border-border/80 bg-card px-3.5 py-2 text-xs font-semibold text-foreground shadow-xs tabular-nums">
            <Calendar className="h-4 w-4 text-primary" aria-hidden="true" />
            <span>Hôm nay: {todayText}</span>
          </div>
        }
      />
      {state.status === 'error' ? <DashboardError error={state.error} onRetry={reload} /> : <ManagementView data={data} user={user} />}
    </>
  )
}
