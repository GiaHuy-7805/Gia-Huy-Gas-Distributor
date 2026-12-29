import {
  BarChartOutlined,
  CarOutlined,
  FireOutlined,
  InboxOutlined,
  TrophyOutlined,
  WalletOutlined,
} from '@ant-design/icons'
import { Space, Tabs, Typography } from 'antd'
import { useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ForbiddenPage } from '../../../shared/components/StatusPages'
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

/** Trang Báo cáo chuẩn Ant Design Pro Tabs. */
export function ReportsPage() {
  const capabilities = getReportCapabilities(useActor())
  const [params, setParams] = useSearchParams()

  const from = params.get('from')
  const to = params.get('to')
  const gran = params.get('gran')
  const group = params.get('group')
  const filter = useMemo(
    () => parseFilter(new URLSearchParams({ from: from ?? '', to: to ?? '', gran: gran ?? '', group: group ?? '' })),
    [from, to, gran, group],
  )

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
    <Space orientation="vertical" size={14} style={{ width: '100%' }}>
      <div>
        <Typography.Title level={3} style={{ margin: 0 }}>Báo cáo &amp; Thống kê</Typography.Title>
        <Typography.Text type="secondary">
          Theo dõi doanh thu, tồn kho, công nợ, chốt giao nhận shipper và đánh giá hiệu suất nhân viên.
        </Typography.Text>
      </div>

      <Tabs
        activeKey={tab}
        onChange={(value) => update({ tab: value })}
        items={[
          { key: 'revenue', label: 'Doanh thu', icon: <BarChartOutlined /> },
          { key: 'inventory', label: 'Kho hàng', icon: <InboxOutlined /> },
          { key: 'debt', label: 'Công nợ', icon: <WalletOutlined /> },
          { key: 'shippers', label: 'Chốt giao nhận', icon: <CarOutlined /> },
          { key: 'performance', label: 'Hiệu suất NV', icon: <TrophyOutlined /> },
          { key: 'refill', label: 'Gọi lại gas', icon: <FireOutlined /> },
        ]}
      />

      {showGlobalFilter ? (
        <ReportFilterBar
          filter={filter}
          showGranularity={tab === 'revenue'}
          onChange={(next) => update({ from: next.range.from, to: next.range.to, gran: next.granularity, group: next.group })}
        />
      ) : null}

      {tab === 'revenue' ? <RevenueTab filter={filter} /> : null}
      {tab === 'inventory' ? <InventoryTab /> : null}
      {tab === 'debt' ? <DebtTab group={filter.group} /> : null}
      {tab === 'shippers' ? <ShipperSettlementTab /> : null}
      {tab === 'performance' ? <EmployeePerformanceTab /> : null}
      {tab === 'refill' ? <RefillReminderTab /> : null}
    </Space>
  )
}
