import { Award, BarChart3, Flame, Package, Truck, Wallet } from 'lucide-react'
import { useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import { PageHeader } from '../../../shared/components/PageHeader'
import { ForbiddenPage } from '../../../shared/components/StatusPages'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../../../shared/ui'
import { isIsoDate, todayIsoDate } from '../../../shared/utils/date'
import { useActor } from '../../auth/useActor'
import { DebtTab } from '../components/DebtTab'
import { EmployeePerformanceTab } from '../components/EmployeePerformanceTab'
import { InventoryTab } from '../components/InventoryTab'
import { RefillReminderTab } from '../components/RefillReminderTab'
import { ReportFilterBar } from '../components/ReportFilterBar'
import { RevenueTab } from '../components/RevenueTab'
import { ShipperSettlementTab } from '../components/ShipperSettlementTab'
import { defaultRange, validateRange } from '../dateRange'
import { getReportCapabilities } from '../permissions'
import type { Granularity, ReportFilter } from '../types'

const TABS = ['revenue', 'inventory', 'debt', 'shippers', 'performance', 'refill'] as const
type TabId = (typeof TABS)[number]

function parseFilter(params: URLSearchParams): ReportFilter {
  const fallback = defaultRange(todayIsoDate())
  const from = params.get('from') ?? ''
  const to = params.get('to') ?? ''
  const range = isIsoDate(from) && isIsoDate(to) && validateRange({ from, to }) === null ? { from, to } : fallback
  const granularity = params.get('gran')
  const group = params.get('group')
  return {
    range,
    granularity: granularity === 'WEEK' || granularity === 'MONTH' ? (granularity satisfies Granularity) : 'DAY',
    group: group === 'LE' || group === 'QUAN' ? group : 'ALL',
  }
}

/** UC-20, UC-21, UC-23. Bộ lọc nằm trong URL nên các tab dùng chung và chia sẻ được. */
export function ReportsPage() {
  const capabilities = getReportCapabilities(useActor())
  const [params, setParams] = useSearchParams()

  const from = params.get('from')
  const to = params.get('to')
  const gran = params.get('gran')
  const group = params.get('group')
  // Giữ cùng một đối tượng `filter` giữa các lần render để không tải lại dữ liệu vô ích.
  const filter = useMemo(() => parseFilter(new URLSearchParams({ from: from ?? '', to: to ?? '', gran: gran ?? '', group: group ?? '' })), [from, to, gran, group])

  const tabParam = params.get('tab')
  const tab: TabId = TABS.find((item) => item === tabParam) ?? 'revenue'

  if (!capabilities.canView) return <ForbiddenPage />

  const update = (changes: Record<string, string | null>) =>
    setParams(
      (current) => {
        const next = new URLSearchParams(current)
        for (const [key, value] of Object.entries(changes)) {
          if (value === null) next.delete(key)
          else next.set(key, value)
        }
        return next
      },
      { replace: true },
    )

  const showGlobalFilter = tab === 'revenue' || tab === 'inventory' || tab === 'debt'

  return (
    <div className="space-y-4">
      <PageHeader
        title="Báo cáo"
        description="Chọn mục báo cáo bên dưới để theo dõi doanh thu, kho, công nợ, chốt ca shipper và đánh giá thưởng cuối năm."
      />

      <Tabs value={tab} onValueChange={(value) => update({ tab: value })}>
        <TabsList aria-label="Loại báo cáo">
          <TabsTrigger value="revenue"><BarChart3 className="h-4 w-4" aria-hidden="true" />Doanh thu</TabsTrigger>
          <TabsTrigger value="inventory"><Package className="h-4 w-4" aria-hidden="true" />Kho</TabsTrigger>
          <TabsTrigger value="debt"><Wallet className="h-4 w-4" aria-hidden="true" />Công nợ</TabsTrigger>
          <TabsTrigger value="shippers"><Truck className="h-4 w-4" aria-hidden="true" />Chốt giao nhận</TabsTrigger>
          <TabsTrigger value="performance"><Award className="h-4 w-4" aria-hidden="true" />Hiệu suất NV</TabsTrigger>
          <TabsTrigger value="refill"><Flame className="h-4 w-4" aria-hidden="true" />Gọi lại gas</TabsTrigger>
        </TabsList>

        {showGlobalFilter ? (
          <div className="pt-4">
            <ReportFilterBar
              filter={filter}
              showGranularity={tab === 'revenue'}
              onChange={(next) => update({ from: next.range.from, to: next.range.to, gran: next.granularity, group: next.group })}
            />
          </div>
        ) : null}

        <TabsContent value="revenue"><RevenueTab filter={filter} /></TabsContent>
        <TabsContent value="inventory"><InventoryTab /></TabsContent>
        <TabsContent value="debt"><DebtTab group={filter.group} /></TabsContent>
        <TabsContent value="shippers"><ShipperSettlementTab /></TabsContent>
        <TabsContent value="performance"><EmployeePerformanceTab /></TabsContent>
        <TabsContent value="refill"><RefillReminderTab /></TabsContent>
      </Tabs>
    </div>
  )
}
