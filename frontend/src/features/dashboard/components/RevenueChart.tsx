import { Card, Empty, Segmented, Skeleton, Typography } from 'antd'
import { useState } from 'react'
import { RevenueAreaChart } from '../../../shared/components/RevenueAreaChart'
import { formatVnd } from '../../../shared/utils/format'
import type { DashboardPeriod, RevenueSeries } from '../types'
import { TrendText } from './TrendText'

const PERIODS: readonly { id: DashboardPeriod; label: string; title: string }[] = [
  { id: 'day', label: '7 ngày', title: 'Doanh thu theo thời gian' },
  { id: 'week', label: '6 tuần', title: 'Doanh thu theo thời gian' },
  { id: 'month', label: '6 tháng', title: 'Doanh thu theo thời gian' },
]

interface RevenueChartProps {
  revenue: Partial<Record<DashboardPeriod, RevenueSeries>> | null
}

/** Biểu đồ doanh thu trên Trang chủ — header tự xuống dòng gọn trên mobile không bị cắt chữ. */
export function RevenueChart({ revenue }: RevenueChartProps) {
  const [selected, setSelected] = useState<DashboardPeriod>('day')
  const available = PERIODS.filter((period) => revenue?.[period.id])
  const activeId = revenue?.[selected] ? selected : available[0]?.id
  const active = PERIODS.find((period) => period.id === activeId)
  const series = activeId ? revenue?.[activeId] : undefined
  const max = series ? Math.max(0, ...series.buckets.flatMap((bucket) => [bucket.amount, bucket.previousAmount])) : 0

  return (
    <Card style={{ height: '100%' }}>
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          gap: 10,
          marginBottom: 14,
        }}
      >
        <div style={{ minWidth: 0 }}>
          <Typography.Text strong style={{ display: 'block', fontSize: 15 }}>
            {active?.title ?? 'Doanh thu theo thời gian'}
          </Typography.Text>
          {series ? (
            <div style={{ fontSize: 12, marginTop: 2 }}>
              <TrendText trend={series.latest} against={series.comparisonLabel} showAmount />
            </div>
          ) : null}
        </div>
        <Segmented<DashboardPeriod>
          size="small"
          value={activeId ?? 'day'}
          onChange={(val) => setSelected(val)}
          options={PERIODS.map((p) => ({
            label: p.label,
            value: p.id,
            disabled: !revenue?.[p.id],
          }))}
        />
      </div>

      {revenue === null ? (
        <Skeleton active paragraph={{ rows: 6 }} />
      ) : !series || !active || max === 0 ? (
        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Chưa có số liệu doanh thu trong kỳ này" style={{ paddingBlock: 40 }} />
      ) : (
        <figure style={{ margin: 0 }}>
          <RevenueAreaChart
            data={series.buckets.map((bucket) => ({
              label: bucket.label,
              current: bucket.amount,
              previous: bucket.previousAmount,
            }))}
            previousLabel={`Kỳ trước (${series.comparisonLabel})`}
            ariaLabel={active.title}
            heightClass="h-56 sm:h-64"
          />
          <table className="sr-only">
            <caption>{active.title}</caption>
            <thead>
              <tr><th>Kỳ</th><th>Kỳ này</th><th>Kỳ trước</th></tr>
            </thead>
            <tbody>
              {series.buckets.map((bucket) => (
                <tr key={bucket.label}><td>{bucket.label}</td><td>{formatVnd(bucket.amount)}</td><td>{formatVnd(bucket.previousAmount)}</td></tr>
              ))}
            </tbody>
          </table>
        </figure>
      )}
    </Card>
  )
}
