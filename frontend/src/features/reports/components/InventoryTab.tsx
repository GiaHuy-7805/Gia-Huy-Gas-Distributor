import { Container, PackageCheck, PackageX, TriangleAlert } from 'lucide-react'
import { useCallback } from 'react'
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { ErrorState, LoadingBlock } from '../../../shared/components/StateBlocks'
import { useAsyncResource } from '../../../shared/hooks/useAsyncResource'
import { Badge, Card, CardContent, CardDescription, CardHeader, CardTitle, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../../shared/ui'
import { formatDateTime, formatQuantity } from '../../../shared/utils/format'
import { reportService } from '../services/reportService'
import type { InventoryReport } from '../types'
import { CHART_COLORS, ChartFrame, ChartTooltip } from './chartParts'
import { ExportCsvButton, Kpi } from './ReportParts'

function csvRows(report: InventoryReport) {
  return [
    ...(report.isDemo ? [['DỮ LIỆU DEMO - không phải số liệu thực của cửa hàng']] : []),
    ['Báo cáo tồn kho', `Tại thời điểm ${formatDateTime(report.asOf)}`],
    [],
    ['Mặt hàng', 'Đơn vị', 'Loại', 'Tồn (bình đầy / số lượng)', 'Vỏ rỗng', 'Mức tối thiểu', 'Dưới mức tối thiểu', 'Thiếu so với mức tối thiểu'],
    ...report.rows.map((row) => [
      row.name, row.unit, row.hasShell ? 'Có vỏ (gas)' : 'Hàng khác', row.stockQty, row.emptyShellQty, row.minStock,
      row.belowMin ? 'Có' : 'Không', row.shortfall,
    ]),
  ]
}

/** UC-20 · BR-22. Tồn hiện tại, không theo khoảng ngày. */
export function InventoryTab() {
  const load = useCallback(() => reportService.inventory(), [])
  const { status, data, error, reload } = useAsyncResource(load)

  if (!data) return status === 'error' ? <Card><ErrorState error={error} onRetry={reload} /></Card> : <Card><LoadingBlock label="Đang tổng hợp tồn kho…" /></Card>

  const low = data.rows.filter((row) => row.belowMin)
  const chartData = data.rows.map((row) => ({ name: row.name, stock: row.stockQty, min: row.minStock ?? 0 }))

  return (
    <div className="space-y-4" aria-busy={status === 'loading'}>
      <p className="text-sm text-muted-foreground">Tồn kho là số liệu tại thời điểm {formatDateTime(data.asOf)}; không phụ thuộc khoảng ngày và nhóm khách ở bộ lọc phía trên.</p>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi icon={PackageCheck} label="Bình gas đầy" value={formatQuantity(data.totalFullContainers)}>Tồn bán được của sản phẩm có vỏ</Kpi>
        <Kpi icon={Container} label="Vỏ rỗng" value={formatQuantity(data.totalEmptyShells)}>Tách riêng khỏi bình đầy (BR-01)</Kpi>
        <Kpi icon={PackageX} label="Hàng khác" value={`${data.otherItemCount} mặt hàng`}>Gạo, nước... không có vỏ</Kpi>
        <Kpi icon={TriangleAlert} label="Dưới mức tối thiểu" value={`${data.belowMinCount} mặt hàng`} tone={data.belowMinCount > 0 ? 'danger' : undefined}>
          Mức tối thiểu do ADMIN cấu hình (BR-22)
        </Kpi>
      </div>

      {low.length > 0 ? (
        <div role="alert" className="flex items-start gap-3 rounded-lg border bg-warning-soft p-3 text-sm text-warning">
          <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <p>
            <strong>Gợi ý nhập hàng:</strong> {low.map((row) => `${row.name} (thiếu ${formatQuantity(row.shortfall)} ${row.unit} so với mức tối thiểu)`).join('; ')}.
            Số thiếu chỉ so với mức tối thiểu, chưa phải số lượng đề xuất nhập vì tài liệu chưa quy định cách tính.
          </p>
        </div>
      ) : null}

      <Card>
        <CardHeader className="flex-row flex-wrap items-start justify-between gap-3 space-y-0">
          <div className="space-y-1.5">
            <CardTitle>Tồn so với mức tối thiểu</CardTitle>
            <CardDescription>Bình đầy với sản phẩm có vỏ, số lượng với hàng khác.</CardDescription>
          </div>
          <ExportCsvButton fileName={`bao-cao-ton-kho${data.isDemo ? '_demo' : ''}.csv`} buildRows={() => csvRows(data)} />
        </CardHeader>
        <CardContent className="space-y-6 px-0 pb-0">
          <div className="px-6">
            <ChartFrame label="Biểu đồ tồn kho so với mức tối thiểu theo mặt hàng">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                  <CartesianGrid stroke={CHART_COLORS.grid} strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 12 }} interval={0} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12 }} width={40} />
                  <Tooltip content={(props) => <ChartTooltip {...props} kind="quantity" />} cursor={{ fill: 'hsl(var(--muted))' }} />
                  <Legend verticalAlign="top" height={32} />
                  <Bar dataKey="stock" name="Tồn hiện tại" fill={CHART_COLORS.primary} radius={[3, 3, 0, 0]} maxBarSize={40} />
                  <Bar dataKey="min" name="Mức tối thiểu" fill={CHART_COLORS.accent} radius={[3, 3, 0, 0]} maxBarSize={40} />
                </BarChart>
              </ResponsiveContainer>
            </ChartFrame>
          </div>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Mặt hàng</TableHead>
                <TableHead className="text-right">Tồn (đầy / số lượng)</TableHead>
                <TableHead className="text-right">Vỏ rỗng</TableHead>
                <TableHead className="text-right">Mức tối thiểu</TableHead>
                <TableHead>Tình trạng</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.rows.map((row) => (
                <TableRow key={row.productId}>
                  <TableCell className="font-semibold">{row.name}<p className="text-xs font-normal text-muted-foreground">{row.hasShell ? 'Sản phẩm có vỏ' : 'Hàng khác'} · {row.unit}</p></TableCell>
                  <TableCell className="text-right tabular-nums">{formatQuantity(row.stockQty)}</TableCell>
                  <TableCell className="text-right tabular-nums">{row.emptyShellQty === null ? <span className="text-muted-foreground">—</span> : formatQuantity(row.emptyShellQty)}</TableCell>
                  <TableCell className="text-right tabular-nums">{row.minStock === null ? <span className="text-muted-foreground">Chưa cấu hình</span> : formatQuantity(row.minStock)}</TableCell>
                  <TableCell>{row.belowMin ? <Badge variant="destructive">Dưới mức tối thiểu · thiếu {formatQuantity(row.shortfall)}</Badge> : <Badge variant="success">Đủ tồn</Badge>}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  )
}
