import { Award, Banknote, Container, Printer, Truck } from 'lucide-react'
import { useCallback, useId, useMemo, useState } from 'react'
import { Bar, BarChart, CartesianGrid, Cell, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { FilterChip } from '../../../shared/components/FilterChip'
import { EmptyState, ErrorState, LoadingBlock } from '../../../shared/components/StateBlocks'
import { useAsyncResource } from '../../../shared/hooks/useAsyncResource'
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Label,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../../../shared/ui'
import { todayIsoDate } from '../../../shared/utils/date'
import { formatDate, formatQuantity, formatVnd } from '../../../shared/utils/format'
import { reportService } from '../services/reportService'
import type { ShipperPerformanceReport, ShipperPerformanceRow } from '../types'
import { CHART_AXIS_TICK, CHART_COLORS, ChartLegendBar, ChartTooltip, compactVnd } from './chartParts'
import { ExportCsvButton, Kpi } from './ReportParts'

type PeriodPreset = 'THIS_MONTH' | 'THIS_QUARTER' | 'THIS_YEAR' | 'LAST_YEAR' | 'CUSTOM'
type MetricKey = 'totalOrderAmount' | 'completedOrders' | 'totalCylinders'

function presetRange(preset: Exclude<PeriodPreset, 'CUSTOM'>, today: string): { from: string; to: string } {
  const year = Number(today.slice(0, 4))
  const month = Number(today.slice(5, 7))
  if (preset === 'THIS_MONTH') {
    return { from: `${year}-${String(month).padStart(2, '0')}-01`, to: today }
  }
  if (preset === 'THIS_QUARTER') {
    const qStartMonth = Math.floor((month - 1) / 3) * 3 + 1
    return { from: `${year}-${String(qStartMonth).padStart(2, '0')}-01`, to: today }
  }
  if (preset === 'LAST_YEAR') {
    const prev = year - 1
    return { from: `${prev}-01-01`, to: `${prev}-12-31` }
  }
  return { from: `${year}-01-01`, to: today }
}

function csvRows(report: ShipperPerformanceReport) {
  return [
    ['Báo cáo tổng tiền đơn và năng suất nhân viên giao hàng (Đánh giá thưởng cuối năm)'],
    ['Kỳ báo cáo', `${formatDate(report.from)} - ${formatDate(report.to)}`],
    [],
    [
      'Hạng',
      'Nhân viên',
      'SĐT',
      'Trạng thái',
      'Số đơn hoàn thành',
      'Số ngày chạy đơn',
      'Tổng tiền đơn (VND)',
      'Tiền hàng BR-17 (VND)',
      'Tiền mặt đã thu (VND)',
      'TB mỗi đơn (VND)',
      'Tỷ trọng đóng góp (%)',
      'Bình 12kg',
      'Bình 45kg',
      'Tổng bình gas',
      'Hàng khác (gạo/nước)',
    ],
    ...report.employees.map((e) => [
      e.rank,
      e.shipperName,
      e.shipperPhone,
      e.shipperStatus === 'DANG_LAM' ? 'Đang làm' : 'Đã nghỉ',
      e.completedOrders,
      e.activeDays,
      e.totalOrderAmount,
      e.goodsRevenue,
      e.cashCollected,
      e.averageOrderAmount,
      e.revenueSharePercent,
      e.cylinders12,
      e.cylinders45,
      e.totalCylinders,
      e.otherItemsQty,
    ]),
  ]
}

function rankBadge(rank: number, hasOrders: boolean) {
  if (!hasOrders) return <span className="text-xs text-muted-foreground">—</span>
  if (rank === 1) return <Badge variant="warning" className="font-bold">#1</Badge>
  if (rank === 2) return <Badge variant="info" className="font-bold">#2</Badge>
  if (rank === 3) return <Badge variant="success" className="font-bold">#3</Badge>
  return <span className="text-xs font-semibold tabular-nums text-muted-foreground">#{rank}</span>
}

function formatAxisValue(value: number, metric: MetricKey): string {
  if (metric !== 'totalOrderAmount') return formatQuantity(value)
  return compactVnd(value)
}

function formatBarLabel(value: number, metric: MetricKey): string {
  if (value <= 0) return '0'
  if (metric === 'totalOrderAmount') return compactVnd(value)
  if (metric === 'completedOrders') return `${formatQuantity(value)} đơn`
  return `${formatQuantity(value)} bình`
}

const TOOLTIP_KIND: Record<MetricKey, 'vnd' | 'orders' | 'cylinders'> = {
  totalOrderAmount: 'vnd',
  completedOrders: 'orders',
  totalCylinders: 'cylinders',
}

const METRIC_LABELS: Record<MetricKey, string> = {
  totalOrderAmount: 'Tổng tiền đơn',
  completedOrders: 'Số đơn giao',
  totalCylinders: 'Tổng bình gas',
}

/**
 * Báo cáo tổng tiền đơn và năng suất chạy đơn theo từng nhân viên giao hàng.
 * Phục vụ so sánh đóng góp giữa các nhân viên và làm căn cứ đánh giá thưởng cuối năm.
 */
export function EmployeePerformanceTab() {
  const gradId = useId().replace(/:/g, '')
  const today = todayIsoDate()
  const [preset, setPreset] = useState<PeriodPreset>('THIS_YEAR')
  const [range, setRange] = useState<{ from: string; to: string }>(() => presetRange('THIS_YEAR', today))
  const [metric, setMetric] = useState<MetricKey>('totalOrderAmount')

  const load = useCallback(() => reportService.shipperPerformance(range), [range])
  const { status, data, error, reload } = useAsyncResource(load)

  const selectPreset = (next: Exclude<PeriodPreset, 'CUSTOM'>) => {
    setPreset(next)
    setRange(presetRange(next, today))
  }

  const rankedRows = useMemo<ShipperPerformanceRow[]>(() => {
    if (!data) return []
    return [...data.employees]
      .sort((a, b) => b[metric] - a[metric] || b.totalOrderAmount - a.totalOrderAmount || a.shipperName.localeCompare(b.shipperName, 'vi'))
      .map((row, idx) => ({ ...row, rank: idx + 1 }))
  }, [data, metric])

  const chartData = useMemo(
    () =>
      rankedRows.map((row) => ({
        name: row.shipperName,
        value: row[metric],
        rank: row.rank,
        hasOrders: row.completedOrders > 0,
      })),
    [rankedRows, metric],
  )

  const currentYear = today.slice(0, 4)

  return (
    <div className="space-y-4" aria-busy={status === 'loading'}>
      <div className="flex flex-wrap items-end justify-between gap-3 rounded-xl border border-border/80 bg-card p-3.5 shadow-xs">
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <FilterChip pressed={preset === 'THIS_MONTH'} onClick={() => selectPreset('THIS_MONTH')}>
              Tháng này
            </FilterChip>
            <FilterChip pressed={preset === 'THIS_QUARTER'} onClick={() => selectPreset('THIS_QUARTER')}>
              Quý này
            </FilterChip>
            <FilterChip pressed={preset === 'THIS_YEAR'} onClick={() => selectPreset('THIS_YEAR')}>
              Cả năm {currentYear}
            </FilterChip>
            <FilterChip pressed={preset === 'LAST_YEAR'} onClick={() => selectPreset('LAST_YEAR')}>
              Năm {Number(currentYear) - 1}
            </FilterChip>
          </div>
          <div className="flex flex-wrap items-end gap-3">
            <div className="space-y-1">
              <Label htmlFor="perf-from" className="text-xs font-medium text-muted-foreground">Từ ngày</Label>
              <Input
                id="perf-from"
                type="date"
                value={range.from}
                max={today}
                onChange={(e) => {
                  setPreset('CUSTOM')
                  setRange((cur) => ({ ...cur, from: e.target.value }))
                }}
                className="w-40"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="perf-to" className="text-xs font-medium text-muted-foreground">Đến ngày</Label>
              <Input
                id="perf-to"
                type="date"
                value={range.to}
                max={today}
                onChange={(e) => {
                  setPreset('CUSTOM')
                  setRange((cur) => ({ ...cur, to: e.target.value }))
                }}
                className="w-40"
              />
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="outline" size="sm" onClick={() => window.print()}>
            <Printer className="h-3.5 w-3.5" aria-hidden="true" /> In bảng đánh giá
          </Button>
          {data ? (
            <ExportCsvButton
              fileName={`hieu-suat-nhan-vien_${data.from}_${data.to}.csv`}
              buildRows={() => csvRows(data)}
            />
          ) : null}
        </div>
      </div>

      {!data ? (
        status === 'error' ? <Card><ErrorState error={error} onRetry={reload} /></Card> : <Card><LoadingBlock label="Đang tổng hợp năng suất nhân viên giao hàng…" /></Card>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Kpi icon={Banknote} label="Tổng tiền đơn đã giao" value={formatVnd(data.totalOrderAmount)}>
              Tiền hàng (BR-17): {formatVnd(data.totalGoodsRevenue)}
            </Kpi>
            <Kpi icon={Truck} label="Đơn giao hoàn thành" value={formatQuantity(data.totalCompletedOrders)}>
              {data.activeEmployeeCount}/{data.employees.length} nhân viên có chạy đơn trong kỳ
            </Kpi>
            <Kpi
              icon={Container}
              label="Sản lượng bình gas giao"
              value={`${formatQuantity(data.totalCylinders12 + data.totalCylinders45)} bình`}
            >
              {formatQuantity(data.totalCylinders12)} bình 12kg · {formatQuantity(data.totalCylinders45)} bình 45kg
            </Kpi>
            <Kpi
              icon={Award}
              label="Dẫn đầu năng suất"
              value={data.topPerformerName ?? 'Chưa có'}
              tone={data.topPerformerName ? 'warning' : undefined}
            >
              {data.topPerformerName ? `Tổng đơn chạy: ${formatVnd(data.topPerformerAmount)}` : 'Chưa có đơn hoàn thành trong kỳ'}
            </Kpi>
          </div>

          {rankedRows.length > 0 && data.totalCompletedOrders > 0 ? (
            <Card>
              <CardHeader className="flex-row flex-wrap items-start justify-between gap-3 space-y-0">
                <div className="space-y-1">
                  <CardTitle>Biểu đồ so sánh năng suất nhân viên</CardTitle>
                  <CardDescription>
                    So sánh trực quan theo {METRIC_LABELS[metric].toLowerCase()} từ {formatDate(data.from)} đến {formatDate(data.to)}.
                  </CardDescription>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {(['totalOrderAmount', 'completedOrders', 'totalCylinders'] as const).map((key) => (
                    <FilterChip key={key} pressed={metric === key} onClick={() => setMetric(key)}>
                      {METRIC_LABELS[key]}
                    </FilterChip>
                  ))}
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                <ChartLegendBar
                  items={[
                    { label: 'Dẫn đầu (#1)', color: CHART_COLORS.amber },
                    { label: 'Nhân viên khác', color: CHART_COLORS.primary },
                  ]}
                />
                <div style={{ height: Math.max(220, chartData.length * 48) }} className="w-full min-w-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData} layout="vertical" margin={{ top: 6, right: 68, left: 8, bottom: 6 }}>
                      <defs>
                        <linearGradient id={`perfTop-${gradId}`} x1="0" y1="0" x2="1" y2="0">
                          <stop offset="0%" stopColor="#d97706" />
                          <stop offset="100%" stopColor="#fbbf24" />
                        </linearGradient>
                        <linearGradient id={`perfNorm-${gradId}`} x1="0" y1="0" x2="1" y2="0">
                          <stop offset="0%" stopColor="#0a4685" />
                          <stop offset="100%" stopColor="#38bdf8" />
                        </linearGradient>
                      </defs>
                      <CartesianGrid stroke={CHART_COLORS.grid} strokeDasharray="4 4" strokeOpacity={0.55} horizontal={false} />
                      <XAxis
                        type="number"
                        axisLine={false}
                        tickLine={false}
                        tickFormatter={(v: number) => formatAxisValue(v, metric)}
                        tick={CHART_AXIS_TICK}
                      />
                      <YAxis
                        type="category"
                        dataKey="name"
                        axisLine={false}
                        tickLine={false}
                        width={148}
                        tick={{ fontSize: 13, fontWeight: 600, fill: 'hsl(var(--foreground))' }}
                      />
                      <Tooltip
                        content={(props) => <ChartTooltip {...props} kind={TOOLTIP_KIND[metric]} />}
                        cursor={{ fill: 'hsl(var(--primary) / 0.05)', radius: 10 }}
                      />
                      <Bar dataKey="value" name={METRIC_LABELS[metric]} radius={[0, 10, 10, 0]} maxBarSize={28}>
                        {chartData.map((entry) => (
                          <Cell
                            key={entry.name}
                            fill={entry.rank === 1 && entry.hasOrders ? `url(#perfTop-${gradId})` : `url(#perfNorm-${gradId})`}
                          />
                        ))}
                        <LabelList
                          dataKey="value"
                          position="right"
                          formatter={(val: unknown) => formatBarLabel(Number(val ?? 0), metric)}
                          style={{ fontSize: 12, fontWeight: 700, fill: 'hsl(var(--foreground))' }}
                        />
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>
          ) : null}

          <Card className="overflow-hidden">
            <CardHeader>
              <CardTitle>Bảng xếp hạng & đánh giá thưởng cuối năm</CardTitle>
              <CardDescription>
                Chỉ tính các đơn giao tận nơi đã <strong>Hoàn thành</strong> trong kỳ ({formatDate(data.from)} – {formatDate(data.to)}). Số bình 45kg giúp đánh giá thêm khối lượng vận chuyển nặng.
              </CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              {rankedRows.length === 0 ? (
                <EmptyState
                  icon={Truck}
                  title="Chưa có dữ liệu nhân viên giao hàng"
                  description="Thêm nhân viên giao hàng và hoàn thành đơn giao tận nơi để bắt đầu so sánh năng suất."
                />
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow className="hover:bg-transparent">
                      <TableHead className="w-16 text-center">Hạng</TableHead>
                      <TableHead>Nhân viên</TableHead>
                      <TableHead className="text-right">Đơn / Ngày chạy</TableHead>
                      <TableHead className="text-right">Sản lượng gas</TableHead>
                      <TableHead className="text-right">Tổng tiền đơn</TableHead>
                      <TableHead className="text-right">Tiền mặt thu</TableHead>
                      <TableHead className="text-right">TB / đơn</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rankedRows.map((row) => {
                      const hasOrders = row.completedOrders > 0
                      return (
                        <TableRow key={row.shipperId}>
                          <TableCell className="text-center">{rankBadge(row.rank, hasOrders)}</TableCell>
                          <TableCell>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-semibold text-foreground">{row.shipperName}</span>
                              {row.shipperStatus === 'DA_NGHI' ? <Badge variant="secondary">Đã nghỉ</Badge> : null}
                            </div>
                            {row.shipperPhone ? (
                              <span className="text-xs tabular-nums text-muted-foreground">{row.shipperPhone}</span>
                            ) : null}
                          </TableCell>
                          <TableCell className="whitespace-nowrap text-right tabular-nums">
                            <span className="font-semibold">{formatQuantity(row.completedOrders)} đơn</span>
                            <span className="block text-xs text-muted-foreground">
                              {row.activeDays > 0 ? `${row.activeDays} ngày chạy` : 'Chưa chạy đơn'}
                            </span>
                          </TableCell>
                          <TableCell className="whitespace-nowrap text-right tabular-nums">
                            <span className="font-semibold">{formatQuantity(row.totalCylinders)} bình</span>
                            <span className="block text-xs text-muted-foreground">
                              {row.cylinders12} (12kg) · {row.cylinders45} (45kg)
                              {row.otherItemsQty > 0 ? ` · ${row.otherItemsQty} khác` : ''}
                            </span>
                          </TableCell>
                          <TableCell className="min-w-[11rem] text-right tabular-nums">
                            <div className="font-bold text-primary">{formatVnd(row.totalOrderAmount)}</div>
                            <div className="mt-1 flex items-center justify-end gap-2">
                              <div className="h-1.5 w-20 overflow-hidden rounded-full bg-muted">
                                <div
                                  className="h-full rounded-full bg-primary transition-all"
                                  style={{ width: `${Math.min(100, Math.max(0, row.revenueSharePercent))}%` }}
                                />
                              </div>
                              <span className="w-10 text-right text-xs font-medium text-muted-foreground">
                                {row.revenueSharePercent.toFixed(1)}%
                              </span>
                            </div>
                          </TableCell>
                          <TableCell className="whitespace-nowrap text-right tabular-nums">
                            <span className="font-medium">{formatVnd(row.cashCollected)}</span>
                            <span className="block text-xs text-muted-foreground">Hàng: {formatVnd(row.goodsRevenue)}</span>
                          </TableCell>
                          <TableCell className="whitespace-nowrap text-right tabular-nums text-muted-foreground">
                            {hasOrders ? formatVnd(row.averageOrderAmount) : '—'}
                          </TableCell>
                        </TableRow>
                      )
                    })}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  )
}
