import { Container, Truck, Wallet } from 'lucide-react'
import { formatQuantity, formatVnd } from '../../../shared/utils/format'
import { ShipperOrdersPanel } from '../components/DashboardPanels'
import { KpiCard } from '../components/KpiCard'
import type { ShipperDashboard } from '../types'

/**
 * SHIPPER (UC-25, BR-16): CHỈ dữ liệu giao cho chính người dùng. Không có doanh thu, tồn kho, khách hàng chung hay công nợ.
 * "Tiền đã thu" là tiền mặt shipper nhận khi giao (gồm cọc vỏ nếu có), không phải doanh thu.
 */
export function ShipperView({ data }: { data: ShipperDashboard | null }) {
  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <KpiCard title="Đã giao hôm nay" icon={Truck} value={data ? formatQuantity(data.deliveredCount) : null} caption={data ? 'Đơn hoàn thành của bạn' : undefined} />
        <KpiCard
          title="Tiền đã thu"
          icon={Wallet}
          value={data ? formatVnd(data.collectedAmount) : null}
          caption={data ? 'Tiền mặt thu khi giao, gồm cọc vỏ nếu có. Không phải doanh thu.' : undefined}
        />
        <KpiCard title="Vỏ thu hồi" icon={Container} value={data ? formatQuantity(data.shellsReturned) : null} caption={data ? 'Số vỏ đã thu về hôm nay' : undefined} />
      </div>
      <ShipperOrdersPanel items={data ? data.orders : null} />
    </div>
  )
}
