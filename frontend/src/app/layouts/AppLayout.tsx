import {
  AppstoreOutlined,
  FileTextOutlined,
  HomeOutlined,
  InboxOutlined,
  PlusCircleFilled,
  TeamOutlined,
} from '@ant-design/icons'
import { Drawer, Layout, theme as antdTheme } from 'antd'
import { useEffect, useState, type FocusEvent } from 'react'
import { Link, Outlet, useLocation } from 'react-router-dom'
import { can } from '../../features/auth/permissions'
import { useAuth } from '../../features/auth/useAuth'
import { ROUTE_PATHS } from '../../shared/config/paths'
import { useTheme } from '../../shared/theme/useTheme'
import { buildBreadcrumbs, findRouteForPath } from '../navigation'
import { AppHeader } from './components/AppHeader'
import { SidebarContent } from './components/Sidebar'
import { useSidebarBadges } from './hooks/useSidebarBadges'

const { Sider, Content } = Layout
const SIDER_EXPANDED_WIDTH = 236
const SIDER_COLLAPSED_WIDTH = 64

/**
 * Khung chính chuẩn Ant Design Pro:
 * - Desktop (>= md): Layout.Sider mặc định thu gọn 64px, tự mở rộng 236px mượt dạng overlay khi lia chuột hoặc keyboard focus (không giật layout).
 * - Mobile (< md): Header có logo về Trang chủ + Drawer menu + Thanh điều hướng nhanh dưới đáy (Home / Đơn hàng / Tạo đơn / Khách / Kho).
 */
export function AppLayout() {
  const { user } = useAuth()
  const { pathname } = useLocation()
  const { theme, syncDocument } = useTheme()
  const { token } = antdTheme.useToken()
  const badges = useSidebarBadges()

  const [hovered, setHovered] = useState(false)
  const [focused, setFocused] = useState(false)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(min-width: 768px)').matches
      : true,
  )

  const sidebarExpanded = hovered || focused

  useEffect(() => {
    syncDocument()
  }, [syncDocument])

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return
    const query = window.matchMedia('(min-width: 768px)')
    const onChange = (event: MediaQueryListEvent) => {
      setIsDesktop(event.matches)
      if (event.matches) setDrawerOpen(false)
    }
    setIsDesktop(query.matches)
    query.addEventListener('change', onChange)
    return () => query.removeEventListener('change', onChange)
  }, [])

  const crumbs = buildBreadcrumbs(pathname, user)
  const currentTitle = crumbs[crumbs.length - 1]?.label
  useEffect(() => {
    document.title = currentTitle ? `${currentTitle} · Gia Huy Gas` : 'Gia Huy Gas'
  }, [currentTitle])

  function handleSidebarBlur(event: FocusEvent<HTMLElement>) {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
      setFocused(false)
    }
  }

  const activeRoute = findRouteForPath(pathname)?.path ?? ROUTE_PATHS.dashboard
  const canCreateOrder = can(user, { permissions: ['ORDER_WRITE'] })

  const mobileNavItems = [
    { path: ROUTE_PATHS.dashboard, label: 'Trang chủ', icon: <HomeOutlined /> },
    { path: ROUTE_PATHS.orders, label: 'Đơn hàng', icon: <FileTextOutlined /> },
    ...(canCreateOrder
      ? [{ path: `${ROUTE_PATHS.orders}?create=1`, label: 'Tạo đơn', icon: <PlusCircleFilled style={{ fontSize: 22 }} />, primary: true }]
      : [{ path: ROUTE_PATHS.products, label: 'Sản phẩm', icon: <AppstoreOutlined /> }]),
    { path: ROUTE_PATHS.customers, label: 'Khách', icon: <TeamOutlined /> },
    { path: ROUTE_PATHS.inventory, label: 'Kho', icon: <InboxOutlined /> },
  ]

  return (
    <Layout style={{ minHeight: '100vh', background: token.colorBgLayout }}>
      {isDesktop ? (
        <div
          onMouseEnter={() => setHovered(true)}
          onMouseLeave={() => setHovered(false)}
          onFocus={() => setFocused(true)}
          onBlur={handleSidebarBlur}
          style={{
            position: 'fixed',
            insetInlineStart: 0,
            top: 0,
            bottom: 0,
            zIndex: 50,
            width: sidebarExpanded ? SIDER_EXPANDED_WIDTH : SIDER_COLLAPSED_WIDTH,
            transition: 'width 0.2s cubic-bezier(0.2, 0, 0, 1), box-shadow 0.2s ease',
            boxShadow: sidebarExpanded ? '6px 0 24px rgba(0, 0, 0, 0.12)' : 'none',
          }}
        >
          <Sider
            collapsible
            collapsed={!sidebarExpanded}
            trigger={null}
            width={SIDER_EXPANDED_WIDTH}
            collapsedWidth={SIDER_COLLAPSED_WIDTH}
            theme={theme === 'dark' ? 'dark' : 'light'}
            style={{
              height: '100%',
              overflow: 'hidden',
              borderInlineEnd: `1px solid ${token.colorBorderSecondary}`,
            }}
          >
            <SidebarContent
              mode="desktop"
              collapsed={!sidebarExpanded}
              badges={badges}
              onNavigate={() => {
                setHovered(false)
                setFocused(false)
              }}
            />
          </Sider>
        </div>
      ) : null}

      <Drawer
        placement="left"
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        width={256}
        closable={false}
        styles={{ body: { padding: 0 } }}
      >
        <SidebarContent mode="drawer" collapsed={false} badges={badges} onNavigate={() => setDrawerOpen(false)} />
      </Drawer>

      <Layout
        style={{
          marginInlineStart: isDesktop ? SIDER_COLLAPSED_WIDTH : 0,
          minWidth: 0,
          background: token.colorBgLayout,
        }}
      >
        <AppHeader isDesktop={isDesktop} onOpenMenu={() => setDrawerOpen(true)} />
        <Content
          id="main-content"
          tabIndex={-1}
          style={{
            width: '100%',
            maxWidth: 1520,
            margin: '0 auto',
            padding: isDesktop ? '20px 24px 32px' : '12px 12px 76px',
            minWidth: 0,
          }}
        >
          <Outlet />
        </Content>
      </Layout>

      {/* Thanh điều hướng dưới đáy chỉ dành cho Mobile — bấm 1 chạm về Trang chủ hoặc Tạo đơn ngay */}
      {!isDesktop ? (
        <nav
          aria-label="Điều hướng nhanh di động"
          style={{
            position: 'fixed',
            bottom: 0,
            insetInline: 0,
            zIndex: 45,
            height: 60,
            display: 'grid',
            gridTemplateColumns: `repeat(${mobileNavItems.length}, minmax(0, 1fr))`,
            alignItems: 'center',
            background: token.colorBgContainer,
            borderTop: `1px solid ${token.colorBorderSecondary}`,
            boxShadow: '0 -2px 10px rgba(0, 0, 0, 0.05)',
            paddingBottom: 'env(safe-area-inset-bottom, 0px)',
          }}
        >
          {mobileNavItems.map((item) => {
            const active = !item.primary && activeRoute === item.path
            return (
              <Link
                key={item.path}
                to={item.path}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 2,
                  height: '100%',
                  textDecoration: 'none',
                  color: item.primary ? token.colorPrimary : active ? token.colorPrimary : token.colorTextSecondary,
                  fontWeight: active || item.primary ? 600 : 500,
                }}
              >
                <span style={{ fontSize: item.primary ? 22 : 18, lineHeight: 1 }}>{item.icon}</span>
                <span style={{ fontSize: 10, lineHeight: 1.2 }}>{item.label}</span>
              </Link>
            )
          })}
        </nav>
      ) : null}
    </Layout>
  )
}
