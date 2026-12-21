import { Info } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../../features/auth/useAuth'
import { Drawer } from '../../shared/components/Drawer'
import { env } from '../../shared/config/env'
import { useTheme } from '../../shared/theme/useTheme'
import { cn } from '../../shared/ui'
import { buildBreadcrumbs } from '../navigation'
import { AppHeader } from './components/AppHeader'
import { SidebarContent } from './components/Sidebar'

const SIDEBAR_STORAGE_KEY = 'GiaHuyGas.sidebar.collapsed'

function readCollapsed(): boolean {
  try {
    return window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === 'true'
  } catch {
    return false
  }
}

/**
 * WF-02 · Khung chính dùng chung cho mọi trang sau đăng nhập.
 * - ≥ lg: thanh bên 240px, thu gọn được thành cột biểu tượng 64px (nhớ lựa chọn);
 * - md–lg (tablet): luôn là cột biểu tượng 64px để nhường chỗ cho nội dung;
 * - < md (điện thoại): thanh bên là ngăn kéo mở từ nút menu.
 * Menu và chặn route dựa trên cùng cấu hình quyền (app/routes.ts); backend vẫn kiểm tra quyền thật ở mọi API.
 */
export function AppLayout() {
  const { user } = useAuth()
  const { pathname } = useLocation()
  const { syncDocument } = useTheme()
  const [collapsed, setCollapsed] = useState(readCollapsed)
  const [drawerOpen, setDrawerOpen] = useState(false)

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

  function toggleCollapsed() {
    setCollapsed((previous) => {
      const next = !previous
      try {
        window.localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next))
      } catch {
        // Không lưu được: chỉ áp dụng trong phiên này.
      }
      return next
    })
  }

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-50 focus:rounded-md focus:bg-card focus:px-3 focus:py-2 focus:text-sm focus:font-semibold focus:shadow-md"
      >
        Bỏ qua tới nội dung chính
      </a>

      <aside
        aria-label="Thanh bên"
        className={cn(
          'sticky top-0 hidden h-screen shrink-0 border-r bg-card transition-[width] duration-200 md:block',
          collapsed ? 'w-16' : 'w-16 lg:w-60',
        )}
      >
        <SidebarContent mode="desktop" collapsed={collapsed} onToggleCollapsed={toggleCollapsed} />
      </aside>

      <Drawer open={drawerOpen} onOpenChange={setDrawerOpen} title="Menu điều hướng">
        <SidebarContent mode="drawer" collapsed={false} onNavigate={() => setDrawerOpen(false)} />
      </Drawer>

      <div className="flex min-w-0 flex-1 flex-col">
        <AppHeader onOpenMenu={() => setDrawerOpen(true)} />
        <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-screen-2xl flex-1 p-4 focus:outline-none sm:p-6 lg:p-8">
          {!env.enforceRouteGuard ? (
            <div role="note" className="mb-4 flex items-start gap-3 rounded-lg border bg-info-soft p-3 text-sm text-info">
              <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <p>
                Route guard đang tắt (<code className="font-mono text-xs">VITE_ENFORCE_ROUTE_GUARD=false</code>): menu hiện đủ mọi mục
                và trang mở được mà không cần đăng nhập. Chỉ dùng để xem khung khi phát triển.
              </p>
            </div>
          ) : null}
          <Outlet />
        </main>
      </div>
    </div>
  )
}
