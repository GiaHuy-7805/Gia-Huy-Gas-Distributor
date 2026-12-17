import { Menu } from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'
import { can } from '../../../features/auth/permissions'
import { useAuth } from '../../../features/auth/useAuth'
import { env } from '../../../shared/config/env'
import { ThemeToggle } from '../../../shared/theme/ThemeToggle'
import { Badge, Button } from '../../../shared/ui'
import { buildBreadcrumbs, getHeaderItems, NOTIFICATION_ACCESS } from '../../navigation'
import { MODULE_ROUTES, canAccessRoute } from '../../routes'
import { ROUTE_PATHS } from '../../../shared/config/paths'
import { Breadcrumbs } from './Breadcrumbs'
import { GlobalSearch } from './GlobalSearch'
import { NotificationPopover } from './NotificationPopover'
import { UserMenu } from './UserMenu'

const SEARCH_SCOPES: readonly { path: string; label: string }[] = [
  { path: ROUTE_PATHS.customers, label: 'khách' },
  { path: ROUTE_PATHS.orders, label: 'đơn' },
  { path: ROUTE_PATHS.products, label: 'sản phẩm' },
]

/** Thanh trên: menu (mobile), breadcrumb, tìm nhanh, theme, chuông, ⚙ Cài đặt (ADMIN) và menu tài khoản. */
export function AppHeader({ onOpenMenu }: { onOpenMenu: () => void }) {
  const { user } = useAuth()
  const { pathname } = useLocation()
  const showAll = !env.enforceRouteGuard

  const breadcrumbs = buildBreadcrumbs(pathname, user)
  const headerItems = getHeaderItems(user, showAll)
  const showNotifications = showAll || can(user, NOTIFICATION_ACCESS)
  // Chỉ gợi ý phạm vi tìm kiếm mà người dùng được phép xem.
  const searchScopes = SEARCH_SCOPES.filter((scope) => {
    const route = MODULE_ROUTES.find((item) => item.path === scope.path)
    return route ? showAll || canAccessRoute(user, route) : false
  }).map((scope) => scope.label)

  return (
    <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center gap-2 border-b bg-card px-3 sm:gap-3 sm:px-4 lg:px-6">
      <Button type="button" variant="ghost" size="icon" className="md:hidden" onClick={onOpenMenu} aria-label="Mở menu">
        <Menu className="h-5 w-5" aria-hidden="true" />
      </Button>

      <div className="min-w-0 flex-1 md:flex-none md:basis-1/3">
        <Breadcrumbs items={breadcrumbs} />
      </div>

      <div className="hidden min-w-0 flex-1 justify-center md:flex">
        <GlobalSearch scopes={searchScopes} />
      </div>

      <div className="ml-auto flex items-center gap-0.5 sm:gap-1">
        {env.useMock ? (
          <Badge variant="info" className="mr-1 hidden sm:inline-flex" title="Đăng nhập giả lập, dữ liệu demo">Demo</Badge>
        ) : null}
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
              className="flex h-10 w-10 items-center justify-center rounded-md text-foreground transition-colors duration-fast hover:bg-muted"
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
