import type { ComponentType } from 'react'
import { createBrowserRouter, Navigate, type RouteObject } from 'react-router-dom'
import { RequireAuth } from '../features/auth/components/RequireAuth'
import { RequireAccess } from '../features/auth/components/RequireAccess'
import { ROUTE_PATHS } from '../shared/config/paths'
import { ForbiddenPage, LoadingScreen, NotFoundPage, RouteErrorPage } from '../shared/components/StatusPages'
import { NOTIFICATION_PERMISSION } from '../features/notifications/types'
import { AppPrefixRedirect } from './AppPrefixRedirect'
import { AppLayout } from './layouts/AppLayout'
import { MODULE_ROUTES } from './routes'

/** Tải trang theo yêu cầu: mỗi trang thành một chunk riêng. */
function lazyPage<K extends string>(loader: () => Promise<Record<K, ComponentType>>, exportName: K) {
  return async () => ({ Component: (await loader())[exportName] })
}

const toChildPath = (path: string) => path.replace(/^\//, '')

/** Trang thật của từng module (khai báo tên, vai trò, menu ở `routes.ts`). Test `routes.test.tsx` mở từng route. */
const index = <K extends string>(loader: () => Promise<Record<K, ComponentType>>, name: K): RouteObject => ({
  index: true,
  lazy: lazyPage(loader, name),
})
const child = <K extends string>(path: string, loader: () => Promise<Record<K, ComponentType>>, name: K): RouteObject => ({
  path,
  lazy: lazyPage(loader, name),
})

const modulePages: Record<string, RouteObject[]> = {
  [ROUTE_PATHS.dashboard]: [index(() => import('../features/dashboard/pages/DashboardPage'), 'DashboardPage')],
  [ROUTE_PATHS.orders]: [
    index(() => import('../features/orders/pages/OrdersListPage'), 'OrdersListPage'),
    child(':orderId', () => import('../features/orders/pages/OrderDetailPage'), 'OrderDetailPage'),
  ],
  // `new` đứng trước `:id` để không bị hiểu nhầm là mã.
  [ROUTE_PATHS.customers]: [
    index(() => import('../features/customers/pages/CustomerListPage'), 'CustomerListPage'),
    child('new', () => import('../features/customers/pages/CustomerCreatePage'), 'CustomerCreatePage'),
    child(':customerId', () => import('../features/customers/pages/CustomerDetailPage'), 'CustomerDetailPage'),
    child(':customerId/edit', () => import('../features/customers/pages/CustomerEditPage'), 'CustomerEditPage'),
  ],
  [ROUTE_PATHS.products]: [
    index(() => import('../features/products/pages/ProductListPage'), 'ProductListPage'),
    child('new', () => import('../features/products/pages/ProductCreatePage'), 'ProductCreatePage'),
    child(':productId', () => import('../features/products/pages/ProductDetailPage'), 'ProductDetailPage'),
  ],
  [ROUTE_PATHS.stoves]: [index(() => import('../features/stoves/pages/StovesPage'), 'StovesPage')],
  [ROUTE_PATHS.catalog]: [
    {
      lazy: lazyPage(() => import('../features/catalog/pages/CatalogPage'), 'CatalogPage'),
      children: [
        { index: true, element: <Navigate to={ROUTE_PATHS.catalogBrands} replace /> },
        child('brands', () => import('../features/catalog/pages/BrandsPage'), 'BrandsPage'),
        child('categories', () => import('../features/catalog/pages/CategoriesPage'), 'CategoriesPage'),
      ],
    },
  ],
  [ROUTE_PATHS.inventory]: [
    index(() => import('../features/inventory/pages/InventoryPage'), 'InventoryPage'),
    child('receive', () => import('../features/inventory/pages/ReceiveStockPage'), 'ReceiveStockPage'),
    child('history', () => import('../features/inventory/pages/StockHistoryPage'), 'StockHistoryPage'),
  ],
  [ROUTE_PATHS.reports]: [index(() => import('../features/reports/pages/ReportsPage'), 'ReportsPage')],
  [ROUTE_PATHS.payroll]: [index(() => import('../features/payroll/pages/PayrollPage'), 'PayrollPage')],
  [ROUTE_PATHS.users]: [index(() => import('../features/users/pages/UsersPage'), 'UsersPage')],
  [ROUTE_PATHS.auditLog]: [index(() => import('../features/audit/pages/AuditLogPage'), 'AuditLogPage')],
  [ROUTE_PATHS.settings]: [index(() => import('../features/settings/pages/SettingsPage'), 'SettingsPage')],
}

const moduleRoutes: RouteObject[] = MODULE_ROUTES.map((route) => ({
  path: toChildPath(route.path),
  element: <RequireAccess roles={route.roles} permissions={route.permissions} />,
  children: modulePages[route.path],
}))

const redirect = (path: string, to: string): RouteObject => ({ path: toChildPath(path), element: <Navigate to={to} replace /> })

/** Đường dẫn cũ đã gộp. `/customers` và tab do Task 06-B dựng. */
const legacyRedirects: RouteObject[] = [
  redirect(ROUTE_PATHS.orderCreate, `${ROUTE_PATHS.orders}?create=1`),
  redirect(ROUTE_PATHS.invoices, ROUTE_PATHS.orders),
  redirect(`${ROUTE_PATHS.invoices}/:invoiceId`, ROUTE_PATHS.orders),
  redirect(ROUTE_PATHS.debts, `${ROUTE_PATHS.customers}?tab=debts`),
  redirect(ROUTE_PATHS.containers, `${ROUTE_PATHS.customers}?tab=containers`),
]

/** Trang không nằm trong menu bên: mở từ header. */
const headerRoutes: RouteObject[] = [
  { path: toChildPath(ROUTE_PATHS.profile), lazy: lazyPage(() => import('../features/profile/pages/ProfilePage'), 'ProfilePage') },
  {
    path: toChildPath(ROUTE_PATHS.notifications),
    element: <RequireAccess permissions={[NOTIFICATION_PERMISSION]} />,
    children: [index(() => import('../features/notifications/pages/NotificationsPage'), 'NotificationsPage')],
  },
]

export const router = createBrowserRouter([
  {
    path: '/',
    errorElement: <RouteErrorPage />,
    hydrateFallbackElement: <LoadingScreen />,
    children: [
      // Trang mặc định là Trang chủ; guard sẽ chuyển về /login nếu chưa đăng nhập (khi bật guard).
      { index: true, element: <Navigate to={ROUTE_PATHS.dashboard} replace /> },

      // `/app/...` giữ tương thích với đường dẫn có tiền tố.
      { path: 'app/*', element: <AppPrefixRedirect /> },

      // Công khai
      { path: toChildPath(ROUTE_PATHS.login), lazy: lazyPage(() => import('../features/auth/pages/LoginPage'), 'LoginPage') },
      { path: toChildPath(ROUTE_PATHS.designSystem), lazy: lazyPage(() => import('../features/design-system/pages/DesignSystemPage'), 'DesignSystemPage') },
      { path: toChildPath(ROUTE_PATHS.forbidden), element: <ForbiddenPage /> },

      // Cần đăng nhập
      {
        element: <RequireAuth />,
        children: [
          { path: toChildPath(ROUTE_PATHS.changePassword), lazy: lazyPage(() => import('../features/auth/pages/ChangePasswordPage'), 'ChangePasswordPage') },
          { element: <AppLayout />, children: [...moduleRoutes, ...headerRoutes, ...legacyRedirects] },
        ],
      },

      { path: '*', element: <NotFoundPage /> },
    ],
  },
])