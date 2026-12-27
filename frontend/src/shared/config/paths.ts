/** Đường dẫn của toàn bộ ứng dụng, nơi duy nhất khai báo. */
export const ROUTE_PATHS = {
  root: '/',
  login: '/login',
  changePassword: '/change-password',
  forbidden: '/403',
  designSystem: '/design-system',
  dashboard: '/dashboard',
  orderCreate: '/orders/new',
  orders: '/orders',
  customers: '/customers',
  /** Tĩnh: phải khớp trước `/customers/:customerId`. */
  customerNew: '/customers/new',
  customerDetail: (customerId: string) => `/customers/${encodeURIComponent(customerId)}`,
  customerEdit: (customerId: string) => `/customers/${encodeURIComponent(customerId)}/edit`,
  products: '/products',
  productNew: '/products/new',
  stoves: '/stoves',
  catalog: '/catalog',
  catalogBrands: '/catalog/brands',
  catalogCategories: '/catalog/categories',
  inventory: '/inventory',
  inventoryReceive: '/inventory/receive',
  inventoryHistory: '/inventory/history',
  containers: '/containers',
  debts: '/debts',
  invoices: '/invoices',
  reports: '/reports',
  payroll: '/payroll',
  users: '/users',
  auditLog: '/audit-log',
  settings: '/settings',
  notifications: '/notifications',
  profile: '/profile',
} as const

/** Đường dẫn chi tiết sản phẩm. */
export const productDetailPath = (productId: string) => `/products/${encodeURIComponent(productId)}`

/** Đường dẫn chi tiết đơn giao hàng. */

/** Đường dẫn chi tiết đơn hàng. */
export const orderDetailPath = (orderId: string) => `/orders/${encodeURIComponent(orderId)}`

/** Đường dẫn chi tiết hóa đơn. */
export const invoiceDetailPath = (invoiceId: string) => `/invoices/${encodeURIComponent(invoiceId)}`