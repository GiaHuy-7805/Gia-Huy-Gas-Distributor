import { useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import { DemoDataNotice } from '../../../shared/components/DemoDataNotice'
import { PageHeader } from '../../../shared/components/PageHeader'
import { ForbiddenPage } from '../../../shared/components/StatusPages'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../../../shared/ui'
import { isIsoDate, todayIsoDate } from '../../../shared/utils/date'
import { useActor } from '../../auth/useActor'
import { DebtTab } from '../components/DebtTab'
import { InventoryTab } from '../components/InventoryTab'
import { ReportFilterBar } from '../components/ReportFilterBar'
import { RevenueTab } from '../components/RevenueTab'
import { StaffTab } from '../components/StaffTab'
import { defaultRange, validateRange } from '../dateRange'
import { getReportCapabilities } from '../permissions'
import type { Granularity, ReportFilter } from '../types'

const TABS = ['revenue', 'inventory', 'debt', 'staff'] as const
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

/** UC-20, UC-21, UC-23 (WF-14). Bộ lọc nằm trong URL nên các tab dùng chung và chia sẻ được. */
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

  return (
    <div className="space-y-4">
      <PageHeader title="Báo cáo" description="Doanh thu so với kỳ trước, tồn kho và công nợ. Chỉ ADMIN, MANAGER xem được." />
      <DemoDataNotice scope="Báo cáo" />

      <ReportFilterBar
        filter={filter}
        showGranularity={tab === 'revenue'}
        onChange={(next) => update({ from: next.range.from, to: next.range.to, gran: next.granularity, group: next.group })}
      />

      <Tabs value={tab} onValueChange={(value) => update({ tab: value })}>
        <TabsList aria-label="Loại báo cáo">
          <TabsTrigger value="revenue">Doanh thu</TabsTrigger>
          <TabsTrigger value="inventory">Kho</TabsTrigger>
          <TabsTrigger value="debt">Công nợ</TabsTrigger>
          <TabsTrigger value="staff">Hiệu suất nhân viên</TabsTrigger>
        </TabsList>
        <TabsContent value="revenue"><RevenueTab filter={filter} /></TabsContent>
        <TabsContent value="inventory"><InventoryTab /></TabsContent>
        <TabsContent value="debt"><DebtTab group={filter.group} /></TabsContent>
        <TabsContent value="staff"><StaffTab /></TabsContent>
      </Tabs>
    </div>
  )
}
