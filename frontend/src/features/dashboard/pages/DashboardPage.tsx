import { CalendarOutlined } from '@ant-design/icons'
import { Space, Tag, Typography } from 'antd'
import { useState } from 'react'
import { formatDate } from '../../../shared/utils/format'
import { useAuth } from '../../auth/useAuth'
import { DashboardError, NoDashboardAccess } from '../components/DashboardStates'
import { DASHBOARD_TITLE, canViewDashboard } from '../dashboardView'
import { useDashboard } from '../hooks/useDashboard'
import { ManagementView } from '../views/ManagementView'

/** WF-03 · Trang chủ chuẩn Ant Design Pro. */
export function DashboardPage() {
  const { user } = useAuth()
  const allowed = canViewDashboard(user)
  const { state, reload } = useDashboard(allowed)
  const [todayText] = useState(() => formatDate(new Date()))

  if (!allowed) {
    return (
      <Space orientation="vertical" size={16} style={{ width: '100%' }}>
        <div>
          <Typography.Title level={3} style={{ margin: 0 }}>Trang chủ</Typography.Title>
          {user ? <Typography.Text type="secondary">Xin chào, {user.fullName}.</Typography.Text> : null}
        </div>
        <NoDashboardAccess />
      </Space>
    )
  }

  const data = state.status === 'ready' ? state.data : null

  return (
    <Space orientation="vertical" size={16} style={{ width: '100%' }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <div>
          <Typography.Title level={3} style={{ margin: 0 }}>{DASHBOARD_TITLE}</Typography.Title>
          {user?.fullName ? (
            <Typography.Text type="secondary">Xin chào, {user.fullName}.</Typography.Text>
          ) : null}
        </div>
        <Tag icon={<CalendarOutlined />} color="blue" style={{ padding: '4px 10px', fontSize: 13, marginInlineEnd: 0 }}>
          Hôm nay: {todayText}
        </Tag>
      </div>

      {state.status === 'error' ? <DashboardError error={state.error} onRetry={reload} /> : <ManagementView data={data} user={user} />}
    </Space>
  )
}
