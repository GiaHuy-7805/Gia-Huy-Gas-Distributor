import { hasPermission, PERMISSIONS } from '../auth/permissions'
import type { AuthUser } from '../auth/types'
import type { OrderStatus } from './types'

const isManagerOrOwner = (user: AuthUser | null) => user?.roles.some((role) => role === 'ADMIN' || role === 'MANAGER') ?? false

export const orderPolicy = {
  canView: (user: AuthUser | null) => isManagerOrOwner(user) && hasPermission(user, PERMISSIONS.orderRead),
  canCreate: (user: AuthUser | null) => isManagerOrOwner(user) && hasPermission(user, PERMISSIONS.orderWrite),
  canComplete: (user: AuthUser | null, status: OrderStatus) => status === 'NHAP' && isManagerOrOwner(user) && hasPermission(user, PERMISSIONS.orderWrite),
  canManageFulfillment: isManagerOrOwner,
  canCancel: (user: AuthUser | null, status: OrderStatus) => status === 'NHAP' && isManagerOrOwner(user) && hasPermission(user, PERMISSIONS.orderCancel),
  canViewPayments: (user: AuthUser | null) => isManagerOrOwner(user) && hasPermission(user, PERMISSIONS.paymentRead),
  canViewInvoice: (user: AuthUser | null) => isManagerOrOwner(user) && hasPermission(user, PERMISSIONS.invoiceRead),
}
