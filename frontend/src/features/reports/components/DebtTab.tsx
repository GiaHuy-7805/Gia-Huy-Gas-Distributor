import { Banknote, CalendarClock, CalendarDays, TriangleAlert } from 'lucide-react'
import { useCallback, useState } from 'react'
import { Link } from 'react-router-dom'
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { EmptyState, ErrorState, LoadingBlock } from '../../../shared/components/StateBlocks'
import { ROUTE_PATHS } from '../../../shared/config/paths'
import { useAsyncResource } from '../../../shared/hooks/useAsyncResource'
import { Badge, Button, Card, CardContent, CardDescription, CardHeader, CardTitle, Label, Select, SelectContent, SelectItem, SelectTrigger, SelectValue, StatusBadge, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../../shared/ui'
import { formatDate, formatDateTime, formatVnd } from '../../../shared/utils/format'
import { reportService } from '../services/reportService'
import type { CustomerGroup, DebtReport } from '../types'
import { CHART_COLORS, ChartFrame, ChartTooltip, compactVnd } from './chartParts'
import { ExportCsvButton, Kpi } from './ReportParts'

const GROUP_NAMES = { ALL: 'Tất cả nhóm', LE: 'Khách lẻ (LE)', QUAN: 'Khách quán (QUAN)' } as const
type StatusFilter = 'ALL' | 'OVERDUE'

function csvRows(report: DebtReport) {
  return [
    ...(report.isDemo ? [['DỮ LIỆU DEMO - không phải số liệu thực của cửa hàng']] : []),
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
            <CardDescription>Khách lẻ thu nợ theo kỳ, khách quán thu theo từng đơn (BR-11, BR-12).</CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" asChild><Link to={`${ROUTE_PATHS.customers}?${listParams.toString()}`}>Xem khách đang nợ</Link></Button>
            <ExportCsvButton fileName={`bao-cao-cong-no${data.isDemo ? '_demo' : ''}.csv`} buildRows={() => csvRows(data)} />
          </div>
        </CardHeader>
        <CardContent className="space-y-6 px-0 pb-0">
          <div className="px-6">
            <ChartFrame label="Biểu đồ công nợ theo nhóm khách, tách phần quá hạn">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                  <CartesianGrid stroke={CHART_COLORS.grid} strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                  <YAxis tickFormatter={compactVnd} tick={{ fontSize: 12 }} width={56} />
                  <Tooltip content={(props) => <ChartTooltip {...props} kind="vnd" />} cursor={{ fill: 'hsl(var(--muted))' }} />
                  <Legend verticalAlign="top" height={32} />
                  <Bar dataKey="other" name="Chưa quá hạn" stackId="debt" fill={CHART_COLORS.primary} maxBarSize={72} />
                  <Bar dataKey="overdue" name="Quá hạn" stackId="debt" fill={CHART_COLORS.destructive} radius={[3, 3, 0, 0]} maxBarSize={72} />
                </BarChart>
              </ResponsiveContainer>
            </ChartFrame>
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
                <TableRow>
                  <TableHead>Khách hàng</TableHead>
                  <TableHead>Nhóm</TableHead>
                  <TableHead className="text-right">Tổng nợ</TableHead>
                  <TableHead className="text-right">Quá hạn</TableHead>
                  <TableHead>Hạn sớm nhất</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((row) => (
                  <TableRow key={row.customerId}>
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
