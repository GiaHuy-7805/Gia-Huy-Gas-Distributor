import type { LucideIcon } from 'lucide-react'
import type { AccessRule } from '../features/auth/permissions'
import type { AuthUser } from '../features/auth/types'
import { ROUTE_PATHS } from '../shared/config/paths'
import { canAccessRoute, MODULE_ROUTES, type ModuleRoute, type RouteGroup } from './routes'

export interface NavItem {
  path: string
  title: string
  icon: LucideIcon
}

export interface NavGroup {
  label: RouteGroup | null
  items: NavItem[]
}

export const NOTIFICATION_ACCESS: AccessRule = { permissions: ['NOTIFICATION_READ'] }

function isVisible(user: AuthUser | null, route: ModuleRoute, showAll: boolean): boolean {
  return showAll || canAccessRoute(user, route)
}

export function getRouteTitle(route: ModuleRoute, _user: AuthUser | null): string {
  return route.title
}

export function getNavGroups(user: AuthUser | null, showAll = false): NavGroup[] {
  const groups: NavGroup[] = []
  for (const route of MODULE_ROUTES) {
    if (route.nav !== 'sidebar' || !isVisible(user, route, showAll)) continue
    const label = route.group === 'Tổng quan' ? null : route.group
    let group = groups.find((item) => item.label === label)
    if (!group) {
      group = { label, items: [] }
      groups.push(group)
    }
    group.items.push({ path: route.path, title: getRouteTitle(route, user), icon: route.icon })
  }
  return groups
}

export function getHeaderItems(user: AuthUser | null, showAll = false): NavItem[] {
  return MODULE_ROUTES.filter((route) => route.nav === 'header' && isVisible(user, route, showAll)).map((route) => ({
    path: route.path,
    title: getRouteTitle(route, user),
    icon: route.icon,
  }))
}

export function findRouteForPath(pathname: string): ModuleRoute | undefined {
  const normalized = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname
  return MODULE_ROUTES.filter((route) => normalized === route.path || normalized.startsWith(`${route.path}/`)).sort(
    (a, b) => b.path.length - a.path.length,
  )[0]
}

export interface Breadcrumb {
  label: string
  to?: string
}

const HEADER_PAGE_TITLES: Partial<Record<string, string>> = {
  [ROUTE_PATHS.profile]: 'Hồ sơ',
  [ROUTE_PATHS.notifications]: 'Thông báo',
}

export function buildBreadcrumbs(pathname: string, user: AuthUser | null): Breadcrumb[] {
  const home = MODULE_ROUTES.find((route) => route.path === ROUTE_PATHS.dashboard)
  const homeLabel = home ? getRouteTitle(home, user) : 'Trang chủ'
  const headerTitle = HEADER_PAGE_TITLES[pathname]
  if (headerTitle) return [{ label: homeLabel, to: ROUTE_PATHS.dashboard }, { label: headerTitle }]
  const route = findRouteForPath(pathname)
  if (!route || route.path === ROUTE_PATHS.dashboard) return [{ label: homeLabel }]

  const crumbs: Breadcrumb[] = [{ label: homeLabel, to: ROUTE_PATHS.dashboard }]
  if (route.group !== 'Tổng quan' && route.nav === 'sidebar') crumbs.push({ label: route.group })
  crumbs.push({ label: getRouteTitle(route, user) })
  return crumbs
}
