import { Flame, PanelLeftClose, PanelLeftOpen } from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'
import { useAuth } from '../../../features/auth/useAuth'
import { env } from '../../../shared/config/env'
import { ROUTE_PATHS } from '../../../shared/config/paths'
import { cn } from '../../../shared/ui'
import { findRouteForPath, getNavGroups } from '../../navigation'
import type { SidebarBadges } from '../hooks/useSidebarBadges'

interface SidebarContentProps {
  /** `drawer`: ngăn kéo trên điện thoại (luôn đủ nhãn). `desktop`: cột cố định; dưới lg tự thành cột biểu tượng. */
  mode: 'desktop' | 'drawer'
  collapsed: boolean
  /** Số liệu cảnh báo hiển thị trên các mục Đơn hàng, Khách hàng, Kho. */
  badges?: SidebarBadges
  onToggleCollapsed?: () => void
  /** Gọi khi chọn một mục (đóng ngăn kéo). */
  onNavigate?: () => void
}

interface NavBadgeInfo {
  count: number
  label: string
  pillClass: string
  dotClass: string
}

function badgeForPath(path: string, badges?: SidebarBadges): NavBadgeInfo | null {
  if (!badges) return null
  if (path === ROUTE_PATHS.orders && badges.orders > 0) {
    return {
      count: badges.orders,
      label: `${badges.orders} đơn nháp hôm nay chưa xác nhận`,
      pillClass: 'bg-primary/15 text-primary ring-1 ring-inset ring-primary/25',
      dotClass: 'bg-primary',
    }
  }
  if (path === ROUTE_PATHS.customers && badges.customers > 0) {
    return {
      count: badges.customers,
      label: `${badges.customers} khách hàng đang nợ quá hạn`,
      pillClass: 'bg-destructive/15 text-destructive ring-1 ring-inset ring-destructive/25',
      dotClass: 'bg-destructive',
    }
  }
  if (path === ROUTE_PATHS.inventory && badges.inventory > 0) {
    return {
      count: badges.inventory,
      label: `${badges.inventory} sản phẩm tồn dưới mức tối thiểu`,
      pillClass: 'bg-warning/15 text-warning ring-1 ring-inset ring-warning/30',
      dotClass: 'bg-warning',
    }
  }
  return null
}

/**
 * Menu dựng từ `getNavGroups` (cấu hình duy nhất ở app/routes.ts, lọc theo permission).
 * Ẩn mục chỉ để gọn giao diện; chặn thật nằm ở RequireAccess và backend.
 */
export function SidebarContent({ mode, collapsed, badges, onToggleCollapsed, onNavigate }: SidebarContentProps) {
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
      <div className={cn('flex h-14 shrink-0 items-center border-b border-border/80 px-3', !isDrawer && (collapsed ? 'justify-center' : 'justify-center lg:justify-start'))}>
        <Link to={ROUTE_PATHS.dashboard} onClick={onNavigate} className="flex items-center gap-2.5 rounded-md" aria-label="Gia Huy Gas - Trang chủ">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-primary to-primary-hover text-primary-foreground shadow-sm ring-1 ring-primary/20">
            <Flame className="h-5 w-5" aria-hidden="true" />
          </span>
          <span className={cn('leading-tight', labelClass)}>
            <span className="block text-[15px] font-extrabold tracking-tight text-foreground">Gia Huy Gas</span>
            <span className="block text-[11px] font-medium text-muted-foreground">Quản lý phân phối</span>
          </span>
        </Link>
      </div>

      <nav aria-label="Menu chính" className="min-h-0 flex-1 space-y-0.5 overflow-y-auto px-2.5 py-3">
        {groups.map((group) => (
          <div key={group.label ?? 'home'} className="space-y-0.5">
            {group.label ? (
              <>
                <p
                  className={cn(
                    'px-2.5 pb-1 pt-4 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/85',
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
              const badge = badgeForPath(item.path, badges)
              const tooltip = badge ? `${item.title} (${badge.label})` : item.title
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  onClick={onNavigate}
                  aria-current={active ? 'page' : undefined}
                  title={isDrawer ? badge?.label : tooltip}
                  className={cn(
                    'group relative flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm transition-colors duration-fast',
                    itemLayout,
                    active
                      ? 'bg-primary/10 font-semibold text-primary'
                      : 'font-medium text-foreground/85 hover:bg-muted/80 hover:text-foreground',
                  )}
                >
                  {active ? <span aria-hidden="true" className="absolute inset-y-1.5 left-0 w-[3px] rounded-r-full bg-primary" /> : null}
                  <span className="relative flex shrink-0 items-center justify-center">
                    <Icon className={cn('h-[18px] w-[18px] transition-colors', active ? 'text-primary' : 'text-muted-foreground group-hover:text-foreground')} aria-hidden="true" />
                    {badge ? (
                      <span
                        aria-hidden="true"
                        className={cn(
                          'absolute -right-1 -top-1 h-2 w-2 rounded-full ring-2 ring-card',
                          badge.dotClass,
                          isDrawer ? 'hidden' : collapsed ? 'block' : 'block lg:hidden',
                        )}
                      />
                    ) : null}
                  </span>
                  <span className={cn('min-w-0 flex-1 truncate', labelClass)}>{item.title}</span>
                  {badge ? (
                    <span
                      aria-hidden="true"
                      className={cn(
                        'ml-auto shrink-0 rounded-full px-1.5 py-0.5 text-[11px] font-bold leading-none tabular-nums',
                        badge.pillClass,
                        isDrawer ? 'inline-flex' : collapsed ? 'hidden' : 'hidden lg:inline-flex',
                      )}
                    >
                      {badge.count > 99 ? '99+' : badge.count}
                    </span>
                  ) : null}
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
