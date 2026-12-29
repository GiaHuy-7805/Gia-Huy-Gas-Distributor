import { MenuFoldOutlined, MenuOutlined, MenuUnfoldOutlined, SettingOutlined } from '@ant-design/icons'
import { Button, Layout, Space, Tooltip, theme as antdTheme } from 'antd'
import { useNavigate } from 'react-router-dom'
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
  collapsed: boolean
  onToggleCollapse: () => void
  onOpenMenu: () => void
}

/** Thanh tiêu đề chuẩn Ant Design Pro: nút thu gọn Sider, tìm kiếm nhanh, hướng dẫn, theme, thông báo, cài đặt và tài khoản. */
export function AppHeader({ isDesktop, collapsed, onToggleCollapse, onOpenMenu }: AppHeaderProps) {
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
        gap: 12,
        paddingInline: isDesktop ? 20 : 12,
        height: 56,
        lineHeight: 'normal',
        background: token.colorBgContainer,
        borderBottom: `1px solid ${token.colorBorderSecondary}`,
      }}
    >
      {isDesktop ? (
        <Tooltip title={collapsed ? 'Mở rộng menu' : 'Thu gọn menu'}>
          <Button
            type="text"
            aria-label={collapsed ? 'Mở rộng menu' : 'Thu gọn menu'}
            icon={collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
            onClick={onToggleCollapse}
          />
        </Tooltip>
      ) : (
        <Button type="text" aria-label="Mở menu" icon={<MenuOutlined />} onClick={onOpenMenu} />
      )}

      <div style={{ flex: 1, minWidth: 0, maxWidth: 460 }}>
        <GlobalSearch scopes={searchScopes} />
      </div>

      <Space size={4} style={{ marginInlineStart: 'auto', flexShrink: 0 }}>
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
