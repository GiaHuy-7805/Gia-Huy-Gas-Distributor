import { PageHeader } from '../../../shared/components/PageHeader'
import { env } from '../../../shared/config/env'
import { formatDate } from '../../../shared/utils/format'
import { useAuth } from '../../auth/useAuth'
import { DashboardError, NoDashboardAccess, SimulatedDataNotice } from '../components/DashboardStates'
import { QuickActions } from '../components/QuickActions'
import { DASHBOARD_TITLE, canViewDashboard } from '../dashboardView'
import { getVisibleQuickActions } from '../quickActions'
import { useDashboard } from '../hooks/useDashboard'
import { ManagementView } from '../views/ManagementView'

/**
 * WF-03 · Trang chủ, dựng bên trong App Layout. Chỉ có MỘT bản (quản lý) dùng chung cho ADMIN và MANAGER, quyền `REPORT_READ`.
 * Không còn bản riêng cho nhân viên hay người giao hàng (họ không có tài khoản). Dữ liệu hiện là mô phỏng dẫn xuất từ đơn thật.
 */
export function DashboardPage() {
  const { user } = useAuth()
  const allowed = canViewDashboard(user)
  const { state, reload } = useDashboard(allowed)

  if (!allowed) {
    return (
      <>
        <PageHeader title="Trang chủ" {...(user ? { description: `Xin chào, ${user.fullName}.` } : {})} />
        <NoDashboardAccess />
      </>
    )
  }

  const quickActions = getVisibleQuickActions(user)
  const data = state.status === 'ready' ? state.data : null
  const simulated = data ? data.meta.simulated : env.useMock

  return (
    <>
      <PageHeader
        title={DASHBOARD_TITLE}
        description={`Xin chào, ${user?.fullName ?? ''}. Hôm nay ${formatDate(new Date())}.`}
        {...(quickActions.length > 0 ? { actions: <QuickActions actions={quickActions} /> } : {})}
      />
      {simulated ? <SimulatedDataNotice /> : null}
      {state.status === 'error' ? <DashboardError error={state.error} onRetry={reload} /> : <ManagementView data={data} user={user} />}
    </>
  )
}
