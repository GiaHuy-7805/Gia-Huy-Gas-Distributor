import { MenuOutlined, SettingOutlined } from '@ant-design/icons'
import { Button, Layout, Space, Tooltip, theme as antdTheme } from 'antd'
import { Link, useNavigate } from 'react-router-dom'
import { can } from '../../../features/auth/permissions'
import { useAuth } from '../../../features/auth/useAuth'
import { env } from '../../../shared/config/env'
import { ROUTE_PATHS } from '../../../shared/config/paths'
import { ThemeToggle } from '../../../shared/theme/ThemeToggle'
import { getHeaderItems, NOTIFICATION_ACCESS } from '../../navigation'
import { MODULE_ROUTES, canAccessRoute } from '../../routes'
import { GlobalSearch } from './GlobalSearch'
import { NotificationPopover } from './NotificationPopover'
import { QuickGuidePopover } from './QuickGuidePopover'
import { UserMenu } from './UserMenu'

const { Header } = Layout

const SEARCH_SCOPES: readonly { path: string; label: string }[] = [
  { path: ROUTE_PATHS.orders, label: 'đơn hàng' },
  { path: ROUTE_PATHS.customers, label: 'khách hàng' },
  { path: ROUTE_PATHS.products, label: 'sản phẩm' },
]

interface AppHeaderProps {
  isDesktop: boolean
  onOpenMenu: () => void
}

/** Thanh tiêu đề chuẩn Ant Design Pro — không viền lồng, có logo về Trang chủ trên Mobile. */
export function AppHeader({ isDesktop, onOpenMenu }: AppHeaderProps) {
  const { user } = useAuth()
  const navigate = useNavigate()
  const { token } = antdTheme.useToken()
  const showAll = !env.enforceRouteGuard

  const headerItems = getHeaderItems(user, showAll)
  const showNotifications = showAll || can(user, NOTIFICATION_ACCESS)
  const searchScopes = SEARCH_SCOPES.filter((scope) => {
    const route = MODULE_ROUTES.find((item) => item.path === scope.path)
    return route ? showAll || canAccessRoute(user, route) : false
  }).map((scope) => scope.label)

  return (
    <Header
      style={{
        position: 'sticky',
        top: 0,
        zIndex: 30,
        display: 'flex',
        alignItems: 'center',
        gap: isDesktop ? 12 : 8,
        paddingInline: isDesktop ? 24 : 10,
        height: 56,
        lineHeight: 'normal',
        background: token.colorBgContainer,
        borderBottom: `1px solid ${token.colorBorderSecondary}`,
      }}
    >
      {!isDesktop ? (
        <Space size={4} style={{ flexShrink: 0 }}>
          <Button type="text" aria-label="Mở menu" icon={<MenuOutlined />} onClick={onOpenMenu} />
          <Link
            to={ROUTE_PATHS.dashboard}
            aria-label="Về Trang chủ Gia Huy Gas"
            style={{ display: 'inline-flex', alignItems: 'center', paddingInline: 2 }}
          >
            <img src="/images/logo-giahuy.png" alt="Gia Huy Gas" style={{ width: 26, height: 26, objectFit: 'contain' }} />
          </Link>
        </Space>
      ) : null}

      <div style={{ flex: 1, minWidth: 0, maxWidth: 460 }}>
        <GlobalSearch scopes={searchScopes} />
      </div>

      <Space size={2} style={{ marginInlineStart: 'auto', flexShrink: 0 }}>
        {isDesktop ? <QuickGuidePopover /> : null}
        <ThemeToggle />
        {showNotifications ? <NotificationPopover /> : null}
        {headerItems.map((item) => (
          <Tooltip key={item.path} title={item.title}>
            <Button
              type="text"
              aria-label={item.title}
              icon={<SettingOutlined />}
              onClick={() => navigate(item.path)}
            />
          </Tooltip>
        ))}
        <UserMenu />
      </Space>
    </Header>
  )
}
