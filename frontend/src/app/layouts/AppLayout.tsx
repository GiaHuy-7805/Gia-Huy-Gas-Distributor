import { Drawer, Layout, theme as antdTheme } from 'antd'
import { useEffect, useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../../features/auth/useAuth'
import { useTheme } from '../../shared/theme/useTheme'
import { buildBreadcrumbs } from '../navigation'
import { AppHeader } from './components/AppHeader'
import { SidebarContent } from './components/Sidebar'
import { useSidebarBadges } from './hooks/useSidebarBadges'

const { Sider, Content } = Layout
const SIDER_WIDTH = 236
const SIDER_COLLAPSED_WIDTH = 64
const STORAGE_KEY = 'GiaHuyGas.siderCollapsed'

function readInitialCollapsed(): boolean {
  try {
    return window.localStorage.getItem(STORAGE_KEY) === 'true'
  } catch {
    return false
  }
}

/**
 * Khung chính chuẩn Ant Design Pro:
 * - Desktop (>= md): Layout.Sider cố định bên trái, thu gọn/mở rộng bằng nút bấm trên Header.
 * - Mobile (< md): AntD Drawer mở từ nút menu trên Header.
 */
export function AppLayout() {
  const { user } = useAuth()
  const { pathname } = useLocation()
  const { theme, syncDocument } = useTheme()
  const { token } = antdTheme.useToken()
  const badges = useSidebarBadges()

  const [collapsed, setCollapsed] = useState<boolean>(readInitialCollapsed)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(min-width: 768px)').matches
      : true,
  )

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

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev
      try {
        window.localStorage.setItem(STORAGE_KEY, String(next))
      } catch {
        // ignore storage errors
      }
      return next
    })
  }

  const crumbs = buildBreadcrumbs(pathname, user)
  const currentTitle = crumbs[crumbs.length - 1]?.label
  useEffect(() => {
    document.title = currentTitle ? `${currentTitle} · Gia Huy Gas` : 'Gia Huy Gas'
  }, [currentTitle])

  const siderWidth = isDesktop ? (collapsed ? SIDER_COLLAPSED_WIDTH : SIDER_WIDTH) : 0

  return (
    <Layout style={{ minHeight: '100vh', background: token.colorBgLayout }}>
      {isDesktop ? (
        <Sider
          collapsible
          collapsed={collapsed}
          onCollapse={setCollapsed}
          trigger={null}
          width={SIDER_WIDTH}
          collapsedWidth={SIDER_COLLAPSED_WIDTH}
          theme={theme === 'dark' ? 'dark' : 'light'}
          style={{
            position: 'fixed',
            insetInlineStart: 0,
            top: 0,
            bottom: 0,
            zIndex: 40,
            overflow: 'hidden',
            borderInlineEnd: `1px solid ${token.colorBorderSecondary}`,
          }}
        >
          <SidebarContent mode="desktop" collapsed={collapsed} badges={badges} />
        </Sider>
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

      <Layout style={{ marginInlineStart: siderWidth, transition: 'margin-inline-start 0.2s ease', minWidth: 0, background: token.colorBgLayout }}>
        <AppHeader
          isDesktop={isDesktop}
          collapsed={collapsed}
          onToggleCollapse={toggleCollapsed}
          onOpenMenu={() => setDrawerOpen(true)}
        />
        <Content
          id="main-content"
          tabIndex={-1}
          style={{
            width: '100%',
            maxWidth: 1520,
            margin: '0 auto',
            padding: isDesktop ? '20px 24px 32px' : '14px 12px 24px',
            minWidth: 0,
          }}
        >
          <Outlet />
        </Content>
      </Layout>
    </Layout>
  )
}
