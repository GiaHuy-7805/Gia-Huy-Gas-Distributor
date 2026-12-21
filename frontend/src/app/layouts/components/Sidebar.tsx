import { Flame, PanelLeftClose, PanelLeftOpen } from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'
import { useAuth } from '../../../features/auth/useAuth'
import { env } from '../../../shared/config/env'
import { ROUTE_PATHS } from '../../../shared/config/paths'
import { cn } from '../../../shared/ui'
import { findRouteForPath, getNavGroups } from '../../navigation'

interface SidebarContentProps {
  /** `drawer`: ngăn kéo trên điện thoại (luôn đủ nhãn). `desktop`: cột cố định; dưới lg tự thành cột biểu tượng. */
  mode: 'desktop' | 'drawer'
  collapsed: boolean
  onToggleCollapsed?: () => void
  /** Gọi khi chọn một mục (đóng ngăn kéo). */
  onNavigate?: () => void
}

/**
 * Menu dựng từ `getNavGroups` (cấu hình duy nhất ở app/routes.ts, lọc theo permission).
 * Ẩn mục chỉ để gọn giao diện; chặn thật nằm ở RequireAccess và backend.
 */
export function SidebarContent({ mode, collapsed, onToggleCollapsed, onNavigate }: SidebarContentProps) {
  const { user } = useAuth()
  const { pathname } = useLocation()
  const groups = getNavGroups(user, !env.enforceRouteGuard)
  const activePath = findRouteForPath(pathname)?.path

  const isDrawer = mode === 'drawer'
  // Nhãn: luôn hiện trong ngăn kéo; ở cột cố định chỉ hiện khi mở rộng và màn hình đủ rộng (lg).
  const labelClass = isDrawer ? '' : collapsed ? 'sr-only' : 'sr-only lg:not-sr-only'
  const itemLayout = isDrawer ? 'justify-start' : collapsed ? 'justify-center' : 'justify-center lg:justify-start'

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className={cn('flex h-14 shrink-0 items-center border-b px-3', !isDrawer && (collapsed ? 'justify-center' : 'justify-center lg:justify-start'))}>
        <Link to={ROUTE_PATHS.dashboard} onClick={onNavigate} className="flex items-center gap-3 rounded-md" aria-label="Gia Huy Gas - Trang chủ">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-sm">
            <Flame className="h-5 w-5" aria-hidden="true" />
          </span>
          <span className={cn('leading-tight', labelClass)}>
            <span className="block text-base font-extrabold tracking-tight">Gia Huy Gas</span>
            <span className="block text-xs text-muted-foreground">Quản lý bán hàng</span>
          </span>
        </Link>
      </div>

      <nav aria-label="Menu chính" className="min-h-0 flex-1 space-y-1 overflow-y-auto px-2 py-3">
        {groups.map((group) => (
          <div key={group.label ?? 'home'} className="space-y-1">
            {group.label ? (
              <>
                <p
                  className={cn(
                    'px-3 pb-1 pt-4 text-xs font-semibold uppercase tracking-wider text-muted-foreground',
                    !isDrawer && (collapsed ? 'hidden' : 'hidden lg:block'),
                  )}
                >
                  {group.label}
                </p>
                {!isDrawer ? <div aria-hidden="true" className={cn('mx-2 my-2 border-t', !collapsed && 'lg:hidden')} /> : null}
              </>
            ) : null}
            {group.items.map((item) => {
              const active = item.path === activePath
              const Icon = item.icon
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  onClick={onNavigate}
                  aria-current={active ? 'page' : undefined}
                  title={isDrawer ? undefined : item.title}
                  className={cn(
                    'flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors duration-fast',
                    itemLayout,
                    active ? 'bg-primary/10 text-primary' : 'text-foreground hover:bg-muted',
                  )}
                >
                  <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
                  <span className={cn('truncate', labelClass)}>{item.title}</span>
                </Link>
              )
            })}
          </div>
        ))}
      </nav>

      {!isDrawer && onToggleCollapsed ? (
        <div className="hidden shrink-0 border-t p-2 lg:block">
          <button
            type="button"
            onClick={onToggleCollapsed}
            aria-pressed={collapsed}
            aria-label={collapsed ? 'Mở rộng thanh bên' : 'Thu gọn thanh bên'}
            title={collapsed ? 'Mở rộng thanh bên' : 'Thu gọn thanh bên'}
            className={cn(
              'flex w-full items-center gap-3 rounded-md px-3 py-2 text-sm font-medium text-muted-foreground transition-colors duration-fast hover:bg-muted hover:text-foreground',
              collapsed && 'justify-center',
            )}
          >
            {collapsed ? <PanelLeftOpen className="h-5 w-5 shrink-0" aria-hidden="true" /> : <PanelLeftClose className="h-5 w-5 shrink-0" aria-hidden="true" />}
            {collapsed ? null : <span>Thu gọn</span>}
          </button>
        </div>
      ) : null}
    </div>
  )
}
