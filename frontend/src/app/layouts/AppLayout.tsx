import { useEffect, useState, type FocusEvent } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../../features/auth/useAuth'
import { Drawer } from '../../shared/components/Drawer'
import { useTheme } from '../../shared/theme/useTheme'
import { cn } from '../../shared/ui'
import { buildBreadcrumbs } from '../navigation'
import { AppHeader } from './components/AppHeader'
import { SidebarContent } from './components/Sidebar'
import { useSidebarBadges } from './hooks/useSidebarBadges'

/**
 * WF-02 · Khung chính dùng chung cho mọi trang sau đăng nhập.
 * - Desktop (≥ lg): thanh bên mặc định thu gọn 64px (icon-only), tự mở rộng 240px khi hover hoặc keyboard focus (overlay mượt, không làm giật layout).
 * - Tablet (md–lg): cột biểu tượng 64px, cũng hỗ trợ hover/focus mở rộng mượt.
 * - Mobile (< md): thanh bên là ngăn kéo mở từ nút menu.
 * Menu và chặn route dựa trên cùng cấu hình quyền (app/routes.ts); backend vẫn kiểm tra quyền thật ở mọi API.
 */
export function AppLayout() {
  const { user } = useAuth()
  const { pathname } = useLocation()
  const { syncDocument } = useTheme()
  const badges = useSidebarBadges()
  const [sidebarHovered, setSidebarHovered] = useState(false)
  const [sidebarFocused, setSidebarFocused] = useState(false)
  const [drawerOpen, setDrawerOpen] = useState(false)

  const sidebarExpanded = sidebarHovered || sidebarFocused

  // Trang Design System tự bật/tắt class `.dark` của nó; quay lại khung chính thì áp lại theme đã chọn.
  useEffect(() => {
    syncDocument()
  }, [syncDocument])

  // Màn hình rộng ra từ mobile lên tablet: đóng ngăn kéo (nó chỉ dành cho mobile).
  useEffect(() => {
    const query = window.matchMedia('(min-width: 768px)')
    const onChange = (event: MediaQueryListEvent) => {
      if (event.matches) setDrawerOpen(false)
    }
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
      setSidebarFocused(false)
    }
  }

  return (
    <div className="flex min-h-screen w-full overflow-x-clip bg-background text-foreground">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-50 focus:rounded-md focus:bg-card focus:px-3 focus:py-2 focus:text-sm focus:font-semibold focus:shadow-md"
      >
        Bỏ qua tới nội dung chính
      </a>

      {/* Khung giữ chỗ cố định 64px để nội dung chính không bao giờ bị dịch chuyển hay giật khi Sidebar mở rộng */}
      <div className="relative hidden w-16 shrink-0 md:block">
        <aside
          aria-label="Thanh bên"
          onMouseEnter={() => setSidebarHovered(true)}
          onMouseLeave={() => setSidebarHovered(false)}
          onFocus={() => setSidebarFocused(true)}
          onBlur={handleSidebarBlur}
          className={cn(
            'fixed inset-y-0 left-0 z-40 h-screen overflow-hidden border-r border-sidebar-border bg-sidebar text-sidebar-foreground transition-[width,box-shadow] duration-normal ease-out',
            sidebarExpanded ? 'w-60 shadow-lg' : 'w-16 shadow-none',
          )}
        >
          <SidebarContent
            mode="desktop"
            expanded={sidebarExpanded}
            badges={badges}
            onNavigate={() => {
              setSidebarHovered(false)
              setSidebarFocused(false)
            }}
          />
        </aside>
      </div>

      <Drawer open={drawerOpen} onOpenChange={setDrawerOpen} title="Menu điều hướng">
        <SidebarContent mode="drawer" expanded badges={badges} onNavigate={() => setDrawerOpen(false)} />
      </Drawer>

      <div className="flex min-w-0 flex-1 flex-col">
        <AppHeader onOpenMenu={() => setDrawerOpen(true)} />
        <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-screen-2xl flex-1 px-3 py-3.5 focus:outline-none sm:p-5 lg:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
