import { PageHeader } from '../../../shared/components/PageHeader'
import { env } from '../../../shared/config/env'
import { formatDate } from '../../../shared/utils/format'
import { useAuth } from '../../auth/useAuth'
import { DashboardError, NoDashboardAccess, SimulatedDataNotice } from '../components/DashboardStates'
import { QuickActions } from '../components/QuickActions'
import { DASHBOARD_TITLES, getDashboardView } from '../dashboardView'
import { getVisibleQuickActions } from '../quickActions'
import { useDashboard } from '../hooks/useDashboard'
import { ManagementView } from '../views/ManagementView'
import { ShipperView } from '../views/ShipperView'
import { StaffView } from '../views/StaffView'

/**
 * WF-03 · Trang chủ theo vai trò, dựng bên trong App Layout. Bản nào hiển thị do QUYỀN quyết định
 * (REPORT_READ → quản lý; ORDER_WRITE → nhân viên; MY_DELIVERY_READ → shipper). Dữ liệu hiện là mô phỏng.
 */
export function DashboardPage() {
  const { user } = useAuth()
  const view = getDashboardView(user)
  const { state, reload } = useDashboard(view)

  if (!view) {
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
        title={DASHBOARD_TITLES[view]}
        description={`Xin chào, ${user?.fullName ?? ''}. Hôm nay ${formatDate(new Date())}.`}
        {...(quickActions.length > 0 ? { actions: <QuickActions actions={quickActions} /> } : {})}
      />
      {simulated ? <SimulatedDataNotice /> : null}
      {state.status === 'error' ? (
        <DashboardError error={state.error} onRetry={reload} />
      ) : view === 'management' ? (
        <ManagementView data={data?.view === 'management' ? data : null} user={user} />
      ) : view === 'staff' ? (
        <StaffView data={data?.view === 'staff' ? data : null} user={user} />
      ) : (
        <ShipperView data={data?.view === 'shipper' ? data : null} />
      )}
    </>
  )
}
