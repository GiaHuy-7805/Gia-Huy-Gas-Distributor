import { Package, ShoppingCart, Wallet } from 'lucide-react'
import { can } from '../../auth/permissions'
import type { AuthUser } from '../../auth/types'
import { ROUTE_PATHS } from '../../../shared/config/paths'
import { formatQuantity, formatVnd } from '../../../shared/utils/format'
import { KpiCard } from '../components/KpiCard'
import { BorrowedShellsPanel, DueDebtsPanel, LowStockPanel, RecentOrdersPanel } from '../components/DashboardPanels'
import { RevenueChart } from '../components/RevenueChart'
import { TrendText } from '../components/TrendText'
import type { ManagementDashboard } from '../types'
import { toDateKey } from '../utils/dates'
import { viewAllLink } from '../utils/viewAllLink'

/**
 * Dashboard DUY NHẤT, dùng chung cho ADMIN và MANAGER (WF-03): KPI, biểu đồ doanh thu, cảnh báo tồn, nợ, vỏ, đơn gần đây.
 * Mọi số liệu dẫn xuất từ đơn thật. Từng khối còn kiểm tra permission riêng.
 */
export function ManagementView({ data, user }: { data: ManagementDashboard | null; user: AuthUser | null }) {
  const today = data ? toDateKey(data.meta.asOf) : ''
  const show = (permission: string) => can(user, { permissions: [permission] })
  const debtLink = viewAllLink(user, ROUTE_PATHS.debts, 'Xem công nợ')
  const shellLink = viewAllLink(user, ROUTE_PATHS.containers, 'Xem vỏ bình')
  const orderLink = viewAllLink(user, ROUTE_PATHS.orders, 'Xem tất cả')
  const stockLink = viewAllLink(user, ROUTE_PATHS.inventory, 'Xem kho')

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          title="Doanh thu hôm nay"
          icon={Wallet}
          value={data ? formatVnd(data.todayRevenue.amount) : null}
          caption={
            data ? (
              <>
                <TrendText trend={data.todayRevenue} against="hôm qua cùng giờ" />
                <span className="block">Tiền hàng của đơn hoàn thành, không gồm tiền vỏ</span>
              </>
            ) : undefined
          }
        />
        <KpiCard
          title="Số đơn hôm nay"
          icon={ShoppingCart}
          value={data ? formatQuantity(data.todayOrders.total) : null}
          caption={
            data ? (
              <>
                <span className="block">{`Hoàn thành: ${formatQuantity(data.todayOrders.completed)} · Nháp: ${formatQuantity(data.todayOrders.draft)}`}</span>
                <span className="block">{`Giao tận nơi: ${formatQuantity(data.todayOrders.delivery)} · Tại quầy: ${formatQuantity(data.todayOrders.counter)}`}</span>
              </>
            ) : undefined
          }
        />
        <KpiCard
          title="Tồn bình đầy / Vỏ rỗng"
          icon={Package}
          tone={data && data.stock.belowMinimumCount > 0 ? 'warning' : 'default'}
          value={data ? `${formatQuantity(data.stock.fullCylinders)} / ${formatQuantity(data.stock.emptyShells)}` : null}
          caption={data ? (data.stock.belowMinimumCount > 0 ? `${formatQuantity(data.stock.belowMinimumCount)} loại dưới mức tối thiểu` : 'Không có loại nào dưới mức tối thiểu') : undefined}
        />
        <KpiCard
          title="Nợ đến hạn / quá hạn"
          icon={Wallet}
          tone={data && data.debts.overdueCount > 0 ? 'danger' : 'default'}
          value={data ? `${formatQuantity(data.debts.customerCount)} khách` : null}
          caption={data ? `Tổng: ${formatVnd(data.debts.totalAmount)} · Quá hạn: ${formatQuantity(data.debts.overdueCount)}` : undefined}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        {show('REPORT_READ') ? (
          <div className="lg:col-span-2"><RevenueChart revenue={data ? data.revenue : null} /></div>
        ) : null}
        {show('INVENTORY_READ') ? <LowStockPanel items={data ? data.lowStock : null} {...(stockLink ? { viewAll: stockLink } : {})} /> : null}
      </div>

      <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
        {show('PAYMENT_READ') ? <DueDebtsPanel items={data ? data.dueDebts : null} today={today} {...(debtLink ? { viewAll: debtLink } : {})} /> : null}
        {show('SHELL_READ') ? <BorrowedShellsPanel items={data ? data.borrowedShells : null} {...(shellLink ? { viewAll: shellLink } : {})} /> : null}
        {show('ORDER_READ') ? <RecentOrdersPanel items={data ? data.recentOrders : null} {...(orderLink ? { viewAll: orderLink } : {})} /> : null}
      </div>
    </div>
  )
}
