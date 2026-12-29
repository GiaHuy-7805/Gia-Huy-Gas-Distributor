import { Badge, Menu, Typography, theme as antdTheme, type MenuProps } from 'antd'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../../../features/auth/useAuth'
import { env } from '../../../shared/config/env'
import { ROUTE_PATHS } from '../../../shared/config/paths'
import { useTheme } from '../../../shared/theme/useTheme'
import { findRouteForPath, getNavGroups } from '../../navigation'
import type { SidebarBadges } from '../hooks/useSidebarBadges'

export interface SidebarContentProps {
  mode: 'desktop' | 'drawer'
  collapsed: boolean
  badges?: SidebarBadges
  onNavigate?: () => void
}

function badgeForPath(path: string, badges?: SidebarBadges): { count: number; color: string; title: string } | null {
  if (!badges) return null
  if (path === ROUTE_PATHS.orders && badges.orders > 0) {
    return { count: badges.orders, color: '#1677ff', title: `${badges.orders} đơn chờ xác nhận` }
  }
  if (path === ROUTE_PATHS.customers && badges.customers > 0) {
    return { count: badges.customers, color: '#ff4d4f', title: `${badges.customers} khoản nợ quá hạn` }
  }
  if (path === ROUTE_PATHS.inventory && badges.inventory > 0) {
    return { count: badges.inventory, color: '#faad14', title: `${badges.inventory} sản phẩm dưới mức tối thiểu` }
  }
  return null
}

/**
 * Thanh điều hướng chuẩn Ant Design Pro (`Menu` mode inline + nút thu gọn từ Header).
 */
export function SidebarContent({ mode, collapsed, badges, onNavigate }: SidebarContentProps) {
  const { user } = useAuth()
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const { theme } = useTheme()
  const { token } = antdTheme.useToken()

  const groups = getNavGroups(user, !env.enforceRouteGuard)
  const activePath = findRouteForPath(pathname)?.path ?? ROUTE_PATHS.dashboard
  const isCollapsed = mode === 'desktop' && collapsed

  const menuItems: MenuProps['items'] = groups.flatMap((group) => {
    const children: NonNullable<MenuProps['items']> = group.items.map((item) => {
      const Icon = item.icon
      const badge = badgeForPath(item.path, badges)
      return {
        key: item.path,
        icon: (
          <span style={{ display: 'inline-flex', alignItems: 'center', position: 'relative' }}>
            <Icon className="h-4 w-4" aria-hidden="true" />
            {isCollapsed && badge ? (
              <span
                style={{
                  position: 'absolute',
                  top: -4,
                  right: -6,
                  width: 7,
                  height: 7,
                  borderRadius: '50%',
                  background: badge.color,
                }}
              />
            ) : null}
          </span>
        ),
        label: (
          <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{item.title}</span>
            {!isCollapsed && badge ? (
              <Badge count={badge.count} overflowCount={99} size="small" color={badge.color} title={badge.title} />
            ) : null}
          </span>
        ),
      }
    })

    if (!group.label || isCollapsed) {
      return children
    }

    return [
      {
        type: 'group' as const,
        key: `group-${group.label}`,
        label: (
          <span style={{ fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
            {group.label}
          </span>
        ),
        children,
      },
    ]
  })

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      {/* Thương hiệu Gia Huy Gas ở đầu Sider chuẩn Ant Design Pro */}
      <Link
        to={ROUTE_PATHS.dashboard}
        onClick={onNavigate}
        style={{
          height: 56,
          display: 'flex',
          alignItems: 'center',
          justifyContent: isCollapsed ? 'center' : 'flex-start',
          gap: 10,
          paddingInline: isCollapsed ? 0 : 16,
          borderBottom: `1px solid ${token.colorBorderSecondary}`,
          flexShrink: 0,
          textDecoration: 'none',
        }}
      >
        <img
          src="/images/logo-giahuy.png"
          alt="Gia Huy Gas"
          style={{ width: 30, height: 30, objectFit: 'contain', flexShrink: 0 }}
        />
        {!isCollapsed ? (
          <div style={{ minWidth: 0, lineHeight: 1.2 }}>
            <Typography.Text strong style={{ display: 'block', fontSize: 15, whiteSpace: 'nowrap' }}>
              Gia Huy Gas
            </Typography.Text>
            <Typography.Text type="secondary" style={{ display: 'block', fontSize: 11, whiteSpace: 'nowrap' }}>
              Quản lý phân phối
            </Typography.Text>
          </div>
        ) : null}
      </Link>

      {/* Menu chính Ant Design */}
      <div style={{ flex: 1, overflowY: 'auto', overflowX: 'hidden', paddingBlock: 8 }}>
        <Menu
          mode="inline"
          theme={theme === 'dark' ? 'dark' : 'light'}
          selectedKeys={[activePath]}
          inlineCollapsed={isCollapsed}
          items={menuItems}
          style={{ borderInlineEnd: 0, background: 'transparent' }}
          onClick={({ key }) => {
            navigate(key)
            onNavigate?.()
          }}
        />
      </div>
    </div>
  )
}
