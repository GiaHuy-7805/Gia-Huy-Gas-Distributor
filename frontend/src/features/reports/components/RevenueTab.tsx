import { Banknote, Ban, Landmark, ReceiptText } from 'lucide-react'
import { useCallback } from 'react'
import { Bar, CartesianGrid, ComposedChart, Legend, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { ErrorState, LoadingBlock } from '../../../shared/components/StateBlocks'
import { useAsyncResource } from '../../../shared/hooks/useAsyncResource'
import { Card, CardContent, CardDescription, CardHeader, CardTitle, Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from '../../../shared/ui'
import { formatDate, formatQuantity, formatVnd } from '../../../shared/utils/format'
import { GRANULARITY_LABELS } from '../dateRange'
import { reportService } from '../services/reportService'
import type { ReportFilter, RevenueReport } from '../types'
import { CHART_COLORS, ChartFrame, ChartTooltip, compactVnd } from './chartParts'
import { DeltaBadge } from './DeltaBadge'
import { ExportCsvButton, Kpi } from './ReportParts'

const GROUP_NAMES = { ALL: 'Tất cả nhóm', LE: 'Khách lẻ (LE)', QUAN: 'Khách quán (QUAN)' } as const

function csvRows(report: RevenueReport) {
  return [
    ...(report.isDemo ? [['DỮ LIỆU DEMO - không phải số liệu thực của cửa hàng']] : []),
    ['Báo cáo doanh thu'],
    ['Khoảng thời gian', `${formatDate(report.range.from)} - ${formatDate(report.range.to)}`],
    ['Kỳ trước', `${formatDate(report.previousRange.from)} - ${formatDate(report.previousRange.to)}`],
    ['Nhóm khách', GROUP_NAMES[report.group]],
    ['Ghi chú', 'Doanh thu là tiền hàng của đơn hoàn thành; không gồm cọc vỏ và đơn hủy'],
    [],
    ['Kỳ', 'Từ ngày', 'Đến ngày', 'Doanh thu (VND)', 'Doanh thu kỳ trước (VND)', 'Số đơn'],
    ...report.buckets.map((bucket) => [bucket.label, bucket.from, bucket.to, bucket.revenue, bucket.previousRevenue, bucket.orderCount]),
    ['Tổng', report.range.from, report.range.to, report.current.revenue, report.previous.revenue, report.current.orderCount],
    [],
    ['Cọc vỏ thu (không phải doanh thu, VND)', report.current.depositCollected],
    ['Cọc vỏ hoàn (VND)', report.current.depositRefunded],
    ['Số đơn hủy (không tính doanh thu)', report.current.cancelledOrders],
  ]
}

/** UC-21 · BR-23. */
export function RevenueTab({ filter }: { filter: ReportFilter }) {
  const load = useCallback(() => reportService.revenue(filter), [filter])
  const { status, data, error, reload } = useAsyncResource(load)

  if (!data) return status === 'error' ? <Card><ErrorState error={error} onRetry={reload} /></Card> : <Card><LoadingBlock label="Đang tổng hợp doanh thu…" /></Card>

  const { current, buckets } = data
  const chartData = buckets.map((bucket) => ({ label: bucket.label, revenue: bucket.revenue, previous: bucket.previousRevenue }))
  const sharePercent = (value: number) => (data.current.revenue > 0 ? Math.round((value / data.current.revenue) * 100) : 0)

  return (
    <div className="space-y-4" aria-busy={status === 'loading'}>
      {status === 'error' ? <p role="alert" className="text-sm text-destructive">Không làm mới được báo cáo; đang hiển thị dữ liệu trước đó.</p> : null}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi icon={Banknote} label="Tổng doanh thu" value={formatVnd(current.revenue)}>
          <DeltaBadge delta={data.revenueDelta} />
          <p className="mt-0.5">Kỳ trước: {formatVnd(data.previous.revenue)}</p>
        </Kpi>
        <Kpi icon={ReceiptText} label="Số đơn hoàn thành" value={formatQuantity(current.orderCount)}>
          <DeltaBadge delta={data.orderDelta} money={false} />
        </Kpi>
        <Kpi icon={Landmark} label="Cọc vỏ thu (tách riêng)" value={formatVnd(current.depositCollected)} tone="warning">
          Không tính vào doanh thu. Đã hoàn: {formatVnd(current.depositRefunded)}
        </Kpi>
        <Kpi icon={Ban} label="Đơn đã hủy" value={formatQuantity(current.cancelledOrders)}>
          Không tính vào doanh thu
        </Kpi>
      </div>

      <Card>
        <CardHeader className="flex-row flex-wrap items-start justify-between gap-3 space-y-0">
          <div className="space-y-1.5">
            <CardTitle>Doanh thu {GRANULARITY_LABELS[data.granularity].toLowerCase()}</CardTitle>
            <CardDescription>
              {formatDate(data.range.from)} – {formatDate(data.range.to)}, so với {formatDate(data.previousRange.from)} – {formatDate(data.previousRange.to)} (kỳ trước, cùng độ dài).
              Doanh thu là tiền hàng của đơn hoàn thành, không gồm cọc vỏ và đơn hủy (BR-05b, BR-17).
            </CardDescription>
          </div>
          <ExportCsvButton
            fileName={`bao-cao-doanh-thu_${data.range.from}_${data.range.to}${data.isDemo ? '_demo' : ''}.csv`}
            buildRows={() => csvRows(data)}
          />
        </CardHeader>
        <CardContent className="space-y-6">
          <ChartFrame label={`Biểu đồ doanh thu ${GRANULARITY_LABELS[data.granularity].toLowerCase()} so với kỳ trước`}>
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={chartData} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                <CartesianGrid stroke={CHART_COLORS.grid} strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 12 }} interval="preserveStartEnd" minTickGap={16} />
                <YAxis tickFormatter={compactVnd} tick={{ fontSize: 12 }} width={56} />
                <Tooltip content={(props) => <ChartTooltip {...props} kind="vnd" />} cursor={{ fill: 'hsl(var(--muted))' }} />
                <Legend verticalAlign="top" height={32} />
                <Bar dataKey="revenue" name="Kỳ này" fill={CHART_COLORS.primary} radius={[3, 3, 0, 0]} maxBarSize={36} />
                <Line dataKey="previous" name="Kỳ trước" type="monotone" stroke={CHART_COLORS.accent} strokeWidth={2} dot={false} />
              </ComposedChart>
            </ResponsiveContainer>
          </ChartFrame>

          <div className="grid gap-3 sm:grid-cols-2">
            {(['LE', 'QUAN'] as const).map((group) => (
              <div key={group} className="rounded-lg border p-3">
                <p className="text-sm font-semibold">{GROUP_NAMES[group]}</p>
                <p className="text-lg font-bold tabular-nums">{formatVnd(data.revenueByGroup[group])}</p>
                <p className="text-xs text-muted-foreground">{sharePercent(data.revenueByGroup[group])}% tổng doanh thu kỳ này</p>
              </div>
            ))}
          </div>

          <details className="rounded-lg border">
            <summary className="cursor-pointer px-4 py-3 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">Xem bảng số liệu ({buckets.length} dòng)</summary>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Kỳ</TableHead>
                  <TableHead className="text-right">Doanh thu</TableHead>
                  <TableHead className="text-right">Kỳ trước</TableHead>
                  <TableHead className="text-right">Số đơn</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {buckets.map((bucket) => (
                  <TableRow key={bucket.key}>
                    <TableCell>{bucket.label}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatVnd(bucket.revenue)}</TableCell>
                    <TableCell className="text-right tabular-nums text-muted-foreground">{formatVnd(bucket.previousRevenue)}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatQuantity(bucket.orderCount)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
              <TableFooter>
                <TableRow>
                  <TableCell className="font-semibold">Tổng</TableCell>
                  <TableCell className="text-right font-semibold tabular-nums">{formatVnd(current.revenue)}</TableCell>
                  <TableCell className="text-right font-semibold tabular-nums">{formatVnd(data.previous.revenue)}</TableCell>
                  <TableCell className="text-right font-semibold tabular-nums">{formatQuantity(current.orderCount)}</TableCell>
                </TableRow>
              </TableFooter>
            </Table>
          </details>
        </CardContent>
      </Card>
    </div>
  )
}
