import { Banknote, CalendarClock, CalendarDays, TriangleAlert } from 'lucide-react'
import { useCallback, useId, useState } from 'react'
import { Link } from 'react-router-dom'
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { EmptyState, ErrorState, LoadingBlock } from '../../../shared/components/StateBlocks'
import { ROUTE_PATHS } from '../../../shared/config/paths'
import { useAsyncResource } from '../../../shared/hooks/useAsyncResource'
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Label, Select, SelectContent, SelectItem, SelectTrigger, SelectValue, StatusBadge, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../../shared/ui'
import { formatDate, formatDateTime, formatVnd } from '../../../shared/utils/format'
import { reportService } from '../services/reportService'
import type { CustomerGroup, DebtReport } from '../types'
import { CHART_AXIS_TICK, CHART_COLORS, ChartFrame, ChartLegendBar, ChartTooltip, compactVnd } from './chartParts'
import { ExportCsvButton, Kpi } from './ReportParts'

const GROUP_NAMES = { ALL: 'Tất cả nhóm', LE: 'Khách lẻ (LE)', QUAN: 'Khách quán (QUAN)' } as const
type StatusFilter = 'ALL' | 'OVERDUE'

function csvRows(report: DebtReport) {
  return [
    ['Báo cáo công nợ', `Tại thời điểm ${formatDateTime(report.asOf)}`],
    ['Nhóm khách', GROUP_NAMES[report.group]],
    [],
    ['Tổng nợ (VND)', report.totalDebt],
    ['Quá hạn (VND)', report.overdue.amount],
    ['Đến hạn hôm nay (VND)', report.dueToday.amount],
    ['Chưa đến hạn (VND)', report.notDue.amount],
    [],
    ['Mã khách', 'Tên khách', 'Nhóm', 'Tổng nợ (VND)', 'Nợ quá hạn (VND)', 'Hạn thanh toán sớm nhất'],
    ...report.topCustomers.map((row) => [row.code, row.name, row.group, row.totalDebt, row.overdueDebt, row.earliestDueDate]),
  ]
}

/** Công nợ tại thời điểm hiện tại, tách LE/QUAN. Phân loại hạn theo hôm nay (giờ Việt Nam). */
export function DebtTab({ group }: { group: CustomerGroup | 'ALL' }) {
  const gradId = useId().replace(/:/g, '')
  const load = useCallback(() => reportService.debt(group), [group])
  const { status, data, error, reload } = useAsyncResource(load)
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL')

  if (!data) return status === 'error' ? <Card><ErrorState error={error} onRetry={reload} /></Card> : <Card><LoadingBlock label="Đang tổng hợp công nợ…" /></Card>

  const rows = data.topCustomers.filter((row) => statusFilter === 'ALL' || row.overdueDebt > 0)
  const chartData = (['LE', 'QUAN'] as const).map((key) => ({
    name: key === 'LE' ? 'Khách lẻ' : 'Khách quán',
    overdue: data.byGroup[key].overdue,
    other: data.byGroup[key].total - data.byGroup[key].overdue,
  }))
  const donutData = [
    { name: 'Quá hạn', value: data.overdue.amount, color: CHART_COLORS.destructive },
    { name: 'Đến hạn hôm nay', value: data.dueToday.amount, color: CHART_COLORS.amber },
    { name: 'Chưa đến hạn', value: data.notDue.amount, color: CHART_COLORS.primary },
  ].filter((item) => item.value > 0)
  const listParams = new URLSearchParams({ debt: '1', ...(group === 'ALL' ? {} : { group }) })

  return (
    <div className="space-y-4" aria-busy={status === 'loading'}>
      <p className="text-sm text-muted-foreground">Công nợ tại thời điểm {formatDateTime(data.asOf)}; không phụ thuộc khoảng ngày. Chỉ nhóm khách ở bộ lọc phía trên được áp dụng.</p>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi icon={Banknote} label="Tổng nợ" value={formatVnd(data.totalDebt)}>{data.byGroup.LE.customerCount + data.byGroup.QUAN.customerCount} khách đang nợ</Kpi>
        <Kpi icon={TriangleAlert} label="Quá hạn" value={formatVnd(data.overdue.amount)} tone={data.overdue.amount > 0 ? 'danger' : undefined}>{data.overdue.customerCount} khách</Kpi>
        <Kpi icon={CalendarClock} label="Đến hạn hôm nay" value={formatVnd(data.dueToday.amount)} tone={data.dueToday.amount > 0 ? 'warning' : undefined}>{data.dueToday.customerCount} khách</Kpi>
        <Kpi icon={CalendarDays} label="Chưa đến hạn" value={formatVnd(data.notDue.amount)}>{data.notDue.customerCount} khách</Kpi>
      </div>

      <Card>
        <CardHeader className="flex-row flex-wrap items-start justify-between gap-3 space-y-0">
          <div className="space-y-1.5">
            <CardTitle>Công nợ theo nhóm khách</CardTitle>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" asChild><Link to={`${ROUTE_PATHS.customers}?${listParams.toString()}`}>Xem khách đang nợ</Link></Button>
            <ExportCsvButton fileName={`bao-cao-cong-no.csv`} buildRows={() => csvRows(data)} />
          </div>
        </CardHeader>
        <CardContent className="space-y-6 px-0 pb-0">
          <div className="grid gap-6 px-6 lg:grid-cols-12">
            <div className="space-y-3 lg:col-span-5">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Cơ cấu tuổi nợ</p>
              <div className="relative h-64 w-full min-w-0">
                {donutData.length > 0 ? (
                  <>
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Tooltip content={(props) => <ChartTooltip {...props} kind="vnd" />} />
                        <Pie
                          data={donutData}
                          dataKey="value"
                          nameKey="name"
                          cx="50%"
                          cy="50%"
                          innerRadius={62}
                          outerRadius={92}
                          paddingAngle={3}
                          strokeWidth={0}
                        >
                          {donutData.map((entry) => (
                            <Cell key={entry.name} fill={entry.color} />
                          ))}
                        </Pie>
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                      <span className="text-[11px] font-medium text-muted-foreground">Tổng công nợ</span>
                      <span className="text-base font-extrabold tabular-nums text-foreground">{compactVnd(data.totalDebt)}</span>
                    </div>
                  </>
                ) : (
                  <div className="flex h-full items-center justify-center rounded-xl bg-muted/40 text-sm text-muted-foreground">
                    Không có công nợ mở
                  </div>
                )}
              </div>
              <ChartLegendBar
                items={[
                  { label: 'Quá hạn', color: CHART_COLORS.destructive },
                  { label: 'Hôm nay', color: CHART_COLORS.amber },
                  { label: 'Chưa đến hạn', color: CHART_COLORS.primary },
                ]}
              />
            </div>

            <div className="space-y-3 lg:col-span-7">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Phân bổ theo nhóm khách</p>
                <ChartLegendBar
                  items={[
                    { label: 'Chưa quá hạn', color: CHART_COLORS.primary },
                    { label: 'Quá hạn', color: CHART_COLORS.destructive },
                  ]}
                />
              </div>
              <ChartFrame label="Biểu đồ công nợ theo nhóm khách, tách phần quá hạn" heightClass="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} layout="vertical" margin={{ top: 8, right: 16, bottom: 8, left: 8 }}>
                    <defs>
                      <linearGradient id={`debtNorm-${gradId}`} x1="0" y1="0" x2="1" y2="0">
                        <stop offset="0%" stopColor="#0a4685" />
                        <stop offset="100%" stopColor="#38bdf8" />
                      </linearGradient>
                      <linearGradient id={`debtLate-${gradId}`} x1="0" y1="0" x2="1" y2="0">
                        <stop offset="0%" stopColor="#be123c" />
                        <stop offset="100%" stopColor="#fb7185" />
                      </linearGradient>
                    </defs>
                    <CartesianGrid stroke={CHART_COLORS.grid} strokeDasharray="4 4" strokeOpacity={0.55} horizontal={false} />
                    <XAxis type="number" axisLine={false} tickLine={false} tickFormatter={compactVnd} tick={CHART_AXIS_TICK} />
                    <YAxis type="category" dataKey="name" axisLine={false} tickLine={false} width={96} tick={{ fontSize: 13, fontWeight: 600, fill: 'hsl(var(--foreground))' }} />
                    <Tooltip content={(props) => <ChartTooltip {...props} kind="vnd" />} cursor={{ fill: 'hsl(var(--primary) / 0.05)', radius: 10 }} />
                    <Bar dataKey="other" name="Chưa quá hạn" stackId="debt" fill={`url(#debtNorm-${gradId})`} radius={[8, 0, 0, 8]} maxBarSize={36} />
                    <Bar dataKey="overdue" name="Quá hạn" stackId="debt" fill={`url(#debtLate-${gradId})`} radius={[0, 8, 8, 0]} maxBarSize={36} />
                  </BarChart>
                </ResponsiveContainer>
              </ChartFrame>
            </div>
          </div>

          <div className="flex flex-wrap items-end justify-between gap-3 border-t px-6 pt-4">
            <p className="font-semibold">Khách đang nợ nhiều nhất</p>
            <div className="flex items-center gap-2">
              <Label htmlFor="debt-status">Tình trạng</Label>
              <Select value={statusFilter} onValueChange={(value) => setStatusFilter(value === 'OVERDUE' ? 'OVERDUE' : 'ALL')}>
                <SelectTrigger id="debt-status" className="w-44"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">Tất cả</SelectItem>
                  <SelectItem value="OVERDUE">Có nợ quá hạn</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          {rows.length === 0 ? (
            <EmptyState title="Không có khách phù hợp" description="Không có khách nợ nào khớp bộ lọc hiện tại." />
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="w-12 text-center">STT</TableHead>
                  <TableHead>Khách hàng</TableHead>
                  <TableHead>Nhóm</TableHead>
                  <TableHead className="text-right">Tổng nợ</TableHead>
                  <TableHead className="text-right">Quá hạn</TableHead>
                  <TableHead>Hạn sớm nhất</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((row, index) => (
                  <TableRow key={row.customerId}>
                    <TableCell className="text-center text-xs tabular-nums text-muted-foreground">{index + 1}</TableCell>
                    <TableCell className="font-semibold">
                      <Link to={ROUTE_PATHS.customerDetail(row.customerId)} className="text-primary hover:underline">{row.name}</Link>
                      <p className="font-mono text-xs font-normal text-muted-foreground">{row.code}</p>
                    </TableCell>
                    <TableCell><StatusBadge status={row.group} /></TableCell>
                    <TableCell className="whitespace-nowrap text-right font-semibold tabular-nums">{formatVnd(row.totalDebt)}</TableCell>
                    <TableCell className="whitespace-nowrap text-right tabular-nums">{row.overdueDebt > 0 ? <Badge variant="destructive">{formatVnd(row.overdueDebt)}</Badge> : <span className="text-muted-foreground">—</span>}</TableCell>
                    <TableCell className="whitespace-nowrap">{formatDate(row.earliestDueDate)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
