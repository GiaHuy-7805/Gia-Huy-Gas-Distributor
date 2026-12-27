import { ArrowDownLeft, ArrowUpRight, Banknote, Ban, ReceiptText, Wallet } from 'lucide-react'
import { useCallback } from 'react'
import { RevenueAreaChart } from '../../../shared/components/RevenueAreaChart'
import { ErrorState, LoadingBlock } from '../../../shared/components/StateBlocks'
import { useAsyncResource } from '../../../shared/hooks/useAsyncResource'
import { Card, CardContent, CardDescription, CardHeader, CardTitle, Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from '../../../shared/ui'
import { formatDate, formatQuantity, formatVnd } from '../../../shared/utils/format'
import { GRANULARITY_LABELS } from '../dateRange'
import { reportService } from '../services/reportService'
import type { ReportFilter, RevenueReport } from '../types'
import { DeltaBadge } from './DeltaBadge'
import { ExportCsvButton, Kpi } from './ReportParts'

const GROUP_NAMES = { ALL: 'Tất cả nhóm', LE: 'Khách lẻ (LE)', QUAN: 'Khách quán (QUAN)' } as const

function csvRows(report: RevenueReport) {
  return [
    ['Báo cáo doanh thu'],
    ['Khoảng thời gian', `${formatDate(report.range.from)} - ${formatDate(report.range.to)}`],
    ['Kỳ trước', `${formatDate(report.previousRange.from)} - ${formatDate(report.previousRange.to)}`],
    ['Nhóm khách', GROUP_NAMES[report.group]],
    ['Ghi chú', 'Doanh thu là tiền hàng của đơn hoàn thành; không gồm tiền vỏ, không trừ công nợ, không gồm đơn nháp và đơn hủy'],
    [],
    ['Kỳ', 'Từ ngày', 'Đến ngày', 'Doanh thu (VND)', 'Doanh thu kỳ trước (VND)', 'Số đơn'],
    ...report.buckets.map((bucket) => [bucket.label, bucket.from, bucket.to, bucket.revenue, bucket.previousRevenue, bucket.orderCount]),
    ['Tổng', report.range.from, report.range.to, report.current.revenue, report.previous.revenue, report.current.orderCount],
    [],
    ['Số đơn hủy (không tính doanh thu)', report.current.cancelledOrders],
    ...(report.cashCollectedAmount !== undefined
      ? [
          [],
          ['Đối soát dòng tiền mặt trong kỳ'],
          ['Tiền mặt thực thu (VND)', report.cashCollectedAmount],
          ['Tiền bán vỏ (VND)', report.shellSalesAmount ?? 0],
          ['Chi thu mua vỏ trả khách (VND)', report.storePayoutAmount ?? 0],
          ['Tiền mặt ròng tại két (VND)', report.netCashFlow ?? 0],
        ]
      : []),
  ]
}

/** UC-21 · BR-23. */
export function RevenueTab({ filter }: { filter: ReportFilter }) {
  const load = useCallback(() => reportService.revenue(filter), [filter])
  const { status, data, error, reload } = useAsyncResource(load)

  if (!data) return status === 'error' ? <Card><ErrorState error={error} onRetry={reload} /></Card> : <Card><LoadingBlock label="Đang tổng hợp doanh thu…" /></Card>

  const { current, buckets } = data
  const chartData = buckets.map((bucket) => ({ label: bucket.label, current: bucket.revenue, previous: bucket.previousRevenue }))
  const sharePercent = (value: number) => (data.current.revenue > 0 ? Math.round((value / data.current.revenue) * 100) : 0)

  return (
    <div className="space-y-4" aria-busy={status === 'loading'}>
      {status === 'error' ? <p role="alert" className="text-sm text-destructive">Không làm mới được báo cáo; đang hiển thị dữ liệu trước đó.</p> : null}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <Kpi icon={Banknote} label="Tổng doanh thu" value={formatVnd(current.revenue)}>
          <DeltaBadge delta={data.revenueDelta} />
          <p className="mt-0.5">Kỳ trước: {formatVnd(data.previous.revenue)}</p>
        </Kpi>
        <Kpi icon={ReceiptText} label="Số đơn hoàn thành" value={formatQuantity(current.orderCount)}>
          <DeltaBadge delta={data.orderDelta} money={false} />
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
              {formatDate(data.range.from)} – {formatDate(data.range.to)}, so với {formatDate(data.previousRange.from)} – {formatDate(data.previousRange.to)}.
            </CardDescription>
          </div>
          <ExportCsvButton
            fileName={`bao-cao-doanh-thu_${data.range.from}_${data.range.to}.csv`}
            buildRows={() => csvRows(data)}
          />
        </CardHeader>
        <CardContent className="space-y-6">
          <RevenueAreaChart
            data={chartData}
            previousLabel="Doanh thu kỳ trước"
            ariaLabel={`Biểu đồ doanh thu ${GRANULARITY_LABELS[data.granularity].toLowerCase()} so với kỳ trước`}
            heightClass="h-80"
          />

          {(() => {
            const otherRevenue = Math.max(0, data.current.revenue - data.revenueByGroup.LE - data.revenueByGroup.QUAN)
            return (
              <div className={otherRevenue > 0 ? 'grid gap-3 sm:grid-cols-3' : 'grid gap-3 sm:grid-cols-2'}>
                {(['LE', 'QUAN'] as const).map((group) => (
                  <div key={group} className="rounded-lg border p-3">
                    <p className="text-sm font-semibold">{GROUP_NAMES[group]}</p>
                    <p className="text-lg font-bold tabular-nums">{formatVnd(data.revenueByGroup[group])}</p>
                    <p className="text-xs text-muted-foreground">{sharePercent(data.revenueByGroup[group])}% tổng doanh thu kỳ này</p>
                  </div>
                ))}
                {otherRevenue > 0 ? (
                  <div className="rounded-lg border p-3">
                    <p className="text-sm font-semibold">Khách vãng lai / khác</p>
                    <p className="text-lg font-bold tabular-nums">{formatVnd(otherRevenue)}</p>
                    <p className="text-xs text-muted-foreground">{sharePercent(otherRevenue)}% tổng doanh thu kỳ này</p>
                  </div>
                ) : null}
              </div>
            )
          })()}

          {data.cashCollectedAmount !== undefined ? (
            <div className="rounded-xl border border-primary/20 bg-primary/[0.03] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Wallet className="h-4 w-4 text-primary" aria-hidden="true" />
                  <h4 className="text-sm font-semibold text-foreground">Đối soát dòng tiền mặt trong kỳ</h4>
                </div>
                <span className="text-xs text-muted-foreground">Tách biệt với doanh thu tiền hàng (BR-17)</span>
              </div>
              <dl className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-lg border bg-card p-3">
                  <dt className="flex items-center gap-1 text-xs text-muted-foreground">
                    <ArrowDownLeft className="h-3.5 w-3.5 text-success" aria-hidden="true" /> Tiền mặt thực thu
                  </dt>
                  <dd className="mt-1 text-base font-bold tabular-nums text-foreground">{formatVnd(data.cashCollectedAmount)}</dd>
                </div>
                <div className="rounded-lg border bg-card p-3">
                  <dt className="text-xs text-muted-foreground">Tiền bán vỏ kèm đơn</dt>
                  <dd className="mt-1 text-base font-bold tabular-nums text-foreground">{formatVnd(data.shellSalesAmount ?? 0)}</dd>
                </div>
                <div className="rounded-lg border bg-card p-3">
                  <dt className="flex items-center gap-1 text-xs text-muted-foreground">
                    <ArrowUpRight className="h-3.5 w-3.5 text-warning" aria-hidden="true" /> Chi thu mua vỏ trả khách
                  </dt>
                  <dd className="mt-1 text-base font-bold tabular-nums text-warning">{formatVnd(data.storePayoutAmount ?? 0)}</dd>
                </div>
                <div className="rounded-lg border border-primary/30 bg-card p-3">
                  <dt className="text-xs font-semibold text-primary">Tiền mặt ròng tại két</dt>
                  <dd className="mt-1 text-base font-extrabold tabular-nums text-primary">{formatVnd(data.netCashFlow ?? 0)}</dd>
                </div>
              </dl>
            </div>
          ) : null}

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
