import { Menu } from 'lucide-react'
import { Link } from 'react-router-dom'
import { can } from '../../../features/auth/permissions'
import { useAuth } from '../../../features/auth/useAuth'
import { env } from '../../../shared/config/env'
import { ThemeToggle } from '../../../shared/theme/ThemeToggle'
import { Button } from '../../../shared/ui'
import { getHeaderItems, NOTIFICATION_ACCESS } from '../../navigation'
import { MODULE_ROUTES, canAccessRoute } from '../../routes'
import { ROUTE_PATHS } from '../../../shared/config/paths'
import { GlobalSearch } from './GlobalSearch'
import { NotificationPopover } from './NotificationPopover'
import { QuickGuidePopover } from './QuickGuidePopover'
import { UserMenu } from './UserMenu'

const SEARCH_SCOPES: readonly { path: string; label: string }[] = [
  { path: ROUTE_PATHS.orders, label: 'đơn hàng' },
  { path: ROUTE_PATHS.customers, label: 'khách hàng' },
  { path: ROUTE_PATHS.products, label: 'sản phẩm' },
]

/** Thanh trên: menu (mobile), thanh tìm nhanh đặt đầu thanh (thay breadcrumb), hướng dẫn, theme, chuông, Cài đặt (ADMIN) và tài khoản. */
export function AppHeader({ onOpenMenu }: { onOpenMenu: () => void }) {
  const { user } = useAuth()
  const showAll = !env.enforceRouteGuard

  const headerItems = getHeaderItems(user, showAll)
  const showNotifications = showAll || can(user, NOTIFICATION_ACCESS)
  // Chỉ gợi ý phạm vi tìm kiếm mà người dùng được phép xem.
  const searchScopes = SEARCH_SCOPES.filter((scope) => {
    const route = MODULE_ROUTES.find((item) => item.path === scope.path)
    return route ? showAll || canAccessRoute(user, route) : false
  }).map((scope) => scope.label)

  return (
    <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center gap-1.5 border-b border-border/55 bg-background/80 px-2.5 backdrop-blur-md sm:h-16 sm:gap-3 sm:px-5 lg:px-6">
      <Button type="button" variant="ghost" size="icon" className="h-9 w-9 shrink-0 md:hidden" onClick={onOpenMenu} aria-label="Mở menu">
        <Menu className="h-5 w-5" aria-hidden="true" />
      </Button>

      <div className="min-w-0 flex-1">
        <GlobalSearch scopes={searchScopes} />
      </div>

      <div className="ml-auto flex shrink-0 items-center gap-0.5 sm:gap-1">
        <div className="hidden sm:block">
          <QuickGuidePopover />
        </div>
        <ThemeToggle />
        {showNotifications ? <NotificationPopover /> : null}
        {headerItems.map((item) => {
          const Icon = item.icon
          return (
            <Link
              key={item.path}
              to={item.path}
              aria-label={item.title}
              title={item.title}
              className="flex h-9 w-9 items-center justify-center rounded-xl text-foreground transition-colors duration-fast hover:bg-primary/10 hover:text-primary dark:hover:bg-white/[0.08]"
            >
              <Icon className="h-5 w-5" aria-hidden="true" />
            </Link>
          )
        })}
        <UserMenu />
      </div>
    </header>
  )
}
