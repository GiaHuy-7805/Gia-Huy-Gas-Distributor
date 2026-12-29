import { Link, useLocation } from 'react-router-dom'
import { useAuth } from '../../../features/auth/useAuth'
import { env } from '../../../shared/config/env'
import { ROUTE_PATHS } from '../../../shared/config/paths'
import { cn } from '../../../shared/ui'
import { findRouteForPath, getNavGroups } from '../../navigation'
import type { SidebarBadges } from '../hooks/useSidebarBadges'

interface SidebarContentProps {
  /** `drawer`: ngăn kéo trên điện thoại (luôn mở rộng). `desktop`: tự mở rộng khi hover/focus. */
  mode: 'desktop' | 'drawer'
  expanded: boolean
  /** Số liệu cảnh báo hiển thị trên các mục Đơn hàng, Khách hàng, Kho. */
  badges?: SidebarBadges
  /** Gọi khi chọn một mục (đóng ngăn kéo hoặc thu gọn). */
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
export function SidebarContent({ mode, expanded, badges, onNavigate }: SidebarContentProps) {
  const { user } = useAuth()
  const { pathname } = useLocation()
  const groups = getNavGroups(user, !env.enforceRouteGuard)
  const activePath = findRouteForPath(pathname)?.path

  const isDrawer = mode === 'drawer'
  const showLabels = isDrawer || expanded

  return (
    <div className="flex h-full min-h-0 flex-col bg-gradient-to-b from-sidebar via-sidebar to-secondary/90 text-sidebar-foreground dark:from-[hsl(217_60%_13%)] dark:via-[hsl(216_58%_15%)] dark:to-[hsl(215_56%_18%)]">
      {/* Logo thương hiệu với ngọn lửa Orange Gia Huy Gas — cố định tọa độ X để icon không nhảy khi mở rộng */}
      <div className="flex h-16 shrink-0 items-center px-[13px]">
        <Link
          to={ROUTE_PATHS.dashboard}
          onClick={onNavigate}
          className="flex items-center gap-2.5 overflow-hidden rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          aria-label="Gia Huy Gas - Trang chủ"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/90 p-1 shadow-[0_4px_14px_-2px_hsl(var(--primary)/0.22)] ring-1 ring-border/70 dark:bg-white/[0.08] dark:ring-white/15">
            <img
              src="/images/logo-giahuy.png"
              alt=""
              aria-hidden="true"
              className="h-full w-full object-contain"
            />
          </span>
          <span
            className={cn(
              'whitespace-nowrap leading-tight transition-opacity duration-fast',
              showLabels ? 'opacity-100' : 'pointer-events-none opacity-0',
            )}
          >
            <span className="block text-[15px] font-extrabold tracking-tight text-sidebar-foreground">Gia Huy Gas</span>
            <span className="block text-[11px] font-medium text-sidebar-muted">Quản lý phân phối</span>
          </span>
        </Link>
      </div>

      {/* Menu chính: mọi dòng phân nhóm cố định chiều cao h-6 (24px) và mọi mục cố định h-10 + px-[14px] => 0px lệch dòng khi hover */}
      <nav aria-label="Menu chính" className="min-h-0 flex-1 space-y-0.5 overflow-y-auto overflow-x-hidden px-2 py-1">
        {groups.map((group) => (
          <div key={group.label ?? 'home'} className="space-y-0.5">
            {group.label ? (
              <div className="flex h-6 items-center px-2.5">
                {showLabels ? (
                  <p className="truncate text-[10px] font-bold uppercase tracking-wider text-sidebar-muted/85">
                    {group.label}
                  </p>
                ) : (
                  <div aria-hidden="true" className="mx-auto w-6 border-t border-sidebar-border/80" />
                )}
              </div>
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
                  title={showLabels ? badge?.label : tooltip}
                  className={cn(
                    'group relative flex h-10 items-center justify-start gap-3 rounded-xl px-[14px] text-sm transition-all duration-fast',
                    active
                      ? 'bg-sidebar-active font-semibold text-sidebar-active-foreground shadow-[0_4px_14px_-4px_hsl(var(--primary)/0.38)]'
                      : 'font-medium text-sidebar-foreground/85 hover:bg-sidebar-hover hover:text-sidebar-foreground',
                  )}
                >
                  <span className="relative flex shrink-0 items-center justify-center">
                    <Icon
                      className={cn(
                        'h-[19px] w-[19px] transition-colors',
                        active
                          ? 'text-sidebar-active-foreground'
                          : 'text-sidebar-muted group-hover:text-sidebar-foreground',
                      )}
                      aria-hidden="true"
                    />
                    {badge && !showLabels ? (
                      <span
                        aria-hidden="true"
                        className={cn(
                          'absolute -right-1.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[9px] font-bold leading-none text-white ring-2 ring-sidebar',
                          badge.dotClass,
                        )}
                      >
                        {badge.count > 9 ? '9+' : badge.count}
                      </span>
                    ) : null}
                  </span>
                  <span
                    className={cn(
                      'min-w-0 flex-1 truncate whitespace-nowrap transition-opacity duration-fast',
                      showLabels ? 'opacity-100' : 'sr-only',
                    )}
                  >
                    {item.title}
                  </span>
                  {badge && showLabels ? (
                    <span
                      aria-hidden="true"
                      className={cn(
                        'ml-auto shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold leading-none tabular-nums',
                        active ? 'bg-sidebar-active-foreground/20 text-sidebar-active-foreground' : badge.pillClass,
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

      {/* Banner cuối Sidebar: bình gas PNG tách nền thật + mặt sàn nâu ấm nhẹ & quầng sáng đa sắc dịu, không chữ */}
      <div className="relative mt-auto shrink-0 overflow-hidden px-1.5 pb-2.5 pt-4">
        {/* Quầng sáng xanh dịu phía trên hòa vào nền Sidebar */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-transparent via-primary/[0.06] to-transparent dark:via-sky-400/[0.07]"
        />
        {/* Lớp mặt sàn nâu ấm / đồng nhẹ bên dưới & xung quanh chân bình gas (tạo chiều sâu ấm-lạnh hài hòa) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-[#b5875c]/28 via-[#c79d76]/14 to-transparent dark:from-[#8d5c38]/48 dark:via-[#6e462a]/24 dark:to-transparent"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-3 left-1/2 h-14 w-28 -translate-x-1/2 rounded-full bg-[#c48f60]/30 blur-xl dark:bg-[#b57442]/38"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-3 right-0 h-14 w-12 rounded-full bg-slate-400/20 blur-lg dark:bg-sky-300/12"
        />

        <div
          className={cn(
            'relative z-10 mx-auto flex items-end justify-center transition-all duration-normal',
            showLabels ? 'h-28 w-full px-2' : 'h-16 w-12',
          )}
        >
          <img
            src="/images/sidebar-gas-cylinder.png"
            alt="Bình gas Gia Huy Gas"
            loading="lazy"
            className="h-full w-full object-contain drop-shadow-[0_8px_14px_rgba(68,42,20,0.28)] transition-transform duration-normal dark:drop-shadow-[0_10px_18px_rgba(12,8,4,0.65)]"
          />
        </div>
      </div>
    </div>
  )
}
