import { Package, ShoppingCart, Users, Wallet } from 'lucide-react'
import { can } from '../../auth/permissions'
import type { AuthUser } from '../../auth/types'
import { ROUTE_PATHS } from '../../../shared/config/paths'
import { formatQuantity, formatVnd } from '../../../shared/utils/format'
import { BorrowedShellsPanel, DueDebtsPanel, RecentOrdersPanel, TodayCustomersPanel } from '../components/DashboardPanels'
import { KpiCard } from '../components/KpiCard'
import type { StaffDashboard } from '../types'
import { toDateKey } from '../utils/dates'
import { viewAllLink } from '../utils/viewAllLink'

/**
 * STAFF: thao tác nhanh. Cố ý KHÔNG có doanh thu, biểu đồ hay báo cáo (chỉ ADMIN, MANAGER; BR-23).
 * Nút "Tạo đơn mới" nằm ở đầu trang (QuickActions).
 */
export function StaffView({ data, user }: { data: StaffDashboard | null; user: AuthUser | null }) {
  const today = data ? toDateKey(data.meta.asOf) : ''
  const show = (permission: string) => can(user, { permissions: [permission] })
  const debtLink = viewAllLink(user, ROUTE_PATHS.debts, 'Xem công nợ')
  const shellLink = viewAllLink(user, ROUTE_PATHS.containers, 'Xem vỏ bình')
  const orderLink = viewAllLink(user, ROUTE_PATHS.orders, 'Xem tất cả')
  const customerLink = viewAllLink(user, ROUTE_PATHS.customers, 'Xem tất cả khách hàng')

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard title="Đơn hôm nay" icon={ShoppingCart} value={data ? formatQuantity(data.todayOrderCount) : null} caption={data ? 'Không tính đơn đã hủy' : undefined} />
        <KpiCard title="Khách hôm nay" icon={Users} value={data ? formatQuantity(data.todayCustomers.length) : null} caption={data ? 'Khách có đơn trong ngày' : undefined} />
        <KpiCard
          title="Nợ đến hạn / quá hạn"
          icon={Wallet}
          tone={data && data.debts.overdueCount > 0 ? 'danger' : 'default'}
          value={data ? `${formatQuantity(data.debts.customerCount)} khách` : null}
          caption={data ? `Tổng: ${formatVnd(data.debts.totalAmount)} · Quá hạn: ${formatQuantity(data.debts.overdueCount)}` : undefined}
        />
        <KpiCard
          title="Vỏ đang mượn"
          icon={Package}
          value={data ? formatQuantity(data.borrowedShellTotal) : null}
          caption={data ? `${formatQuantity(data.borrowedShells.length)} khách chưa trả vỏ` : undefined}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {show('ORDER_READ') ? <RecentOrdersPanel items={data ? data.recentOrders : null} {...(orderLink ? { viewAll: orderLink } : {})} /> : null}
        {show('CUSTOMER_READ') ? <TodayCustomersPanel items={data ? data.todayCustomers : null} {...(customerLink ? { viewAll: customerLink } : {})} /> : null}
        {show('PAYMENT_READ') ? <DueDebtsPanel items={data ? data.dueDebts : null} today={today} {...(debtLink ? { viewAll: debtLink } : {})} /> : null}
        {show('SHELL_READ') ? <BorrowedShellsPanel items={data ? data.borrowedShells : null} {...(shellLink ? { viewAll: shellLink } : {})} /> : null}
      </div>
    </div>
  )
}