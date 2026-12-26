import { Container, PackageCheck, PackageX, TriangleAlert } from 'lucide-react'
import { useCallback, useId } from 'react'
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { ErrorState, LoadingBlock } from '../../../shared/components/StateBlocks'
import { useAsyncResource } from '../../../shared/hooks/useAsyncResource'
import { Badge, Card, CardContent, CardHeader, CardTitle, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../../shared/ui'
import { formatDateTime, formatQuantity } from '../../../shared/utils/format'
import { reportService } from '../services/reportService'
import type { InventoryReport } from '../types'
import { CHART_AXIS_TICK, CHART_COLORS, ChartLegendBar, ChartTooltip } from './chartParts'
import { ExportCsvButton, Kpi } from './ReportParts'

function csvRows(report: InventoryReport) {
  return [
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
  const gradId = useId().replace(/:/g, '')
  const load = useCallback(() => reportService.inventory(), [])
  const { status, data, error, reload } = useAsyncResource(load)

  if (!data) return status === 'error' ? <Card><ErrorState error={error} onRetry={reload} /></Card> : <Card><LoadingBlock label="Đang tổng hợp tồn kho…" /></Card>

  const low = data.rows.filter((row) => row.belowMin)
  // Hiển thị tối đa 12 mặt hàng ưu tiên hàng dưới mức tối thiểu trước để biểu đồ luôn thoáng và dễ đọc.
  const chartData = data.rows.slice(0, 12).map((row) => ({
    name: row.name.length > 26 ? `${row.name.slice(0, 25)}…` : row.name,
    fullName: row.name,
    stock: row.stockQty,
    min: row.minStock ?? 0,
    belowMin: row.belowMin,
  }))
  const chartHeight = Math.max(260, chartData.length * 38)

  return (
    <div className="space-y-4" aria-busy={status === 'loading'}>
      <p className="text-sm text-muted-foreground">Số liệu tại {formatDateTime(data.asOf)}.</p>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi icon={PackageCheck} label="Bình gas đầy" value={formatQuantity(data.totalFullContainers)}>Tồn bán được của sản phẩm có vỏ</Kpi>
        <Kpi icon={Container} label="Vỏ rỗng" value={formatQuantity(data.totalEmptyShells)}>Tách riêng khỏi bình đầy</Kpi>
        <Kpi icon={PackageX} label="Hàng khác" value={`${data.otherItemCount} mặt hàng`}>Gạo, nước... không có vỏ</Kpi>
        <Kpi icon={TriangleAlert} label="Dưới mức tối thiểu" value={`${data.belowMinCount} mặt hàng`} tone={data.belowMinCount > 0 ? 'danger' : undefined}>
          Mức tối thiểu do ADMIN cấu hình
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
          </div>
          <ExportCsvButton fileName={`bao-cao-ton-kho.csv`} buildRows={() => csvRows(data)} />
        </CardHeader>
        <CardContent className="space-y-6 px-0 pb-0">
          <div className="space-y-3 px-6">
            <ChartLegendBar
              items={[
                { label: 'Đủ tồn kho', color: CHART_COLORS.primary },
                { label: 'Dưới mức tối thiểu', color: CHART_COLORS.destructive },
                { label: 'Mức tối thiểu', color: CHART_COLORS.amber },
              ]}
            />
            <div role="group" aria-label="Biểu đồ tồn kho so với mức tối thiểu theo mặt hàng" style={{ height: chartHeight }} className="w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} layout="vertical" margin={{ top: 4, right: 16, bottom: 4, left: 4 }} barGap={3}>
                  <defs>
                    <linearGradient id={`invOk-${gradId}`} x1="0" y1="0" x2="1" y2="0">
                      <stop offset="0%" stopColor="#0a4685" />
                      <stop offset="100%" stopColor="#0ea5e9" />
                    </linearGradient>
                    <linearGradient id={`invLow-${gradId}`} x1="0" y1="0" x2="1" y2="0">
                      <stop offset="0%" stopColor="#be123c" />
                      <stop offset="100%" stopColor="#fb7185" />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke={CHART_COLORS.grid} strokeDasharray="4 4" strokeOpacity={0.55} horizontal={false} />
                  <XAxis type="number" allowDecimals={false} axisLine={false} tickLine={false} tick={CHART_AXIS_TICK} />
                  <YAxis type="category" dataKey="name" axisLine={false} tickLine={false} width={175} tick={{ fontSize: 12, fill: 'hsl(var(--foreground))' }} />
                  <Tooltip content={(props) => <ChartTooltip {...props} kind="quantity" />} cursor={{ fill: 'hsl(var(--primary) / 0.05)', radius: 8 }} />
                  <Bar dataKey="stock" name="Tồn hiện tại" radius={[0, 8, 8, 0]} maxBarSize={18}>
                    {chartData.map((entry) => (
                      <Cell key={entry.fullName} fill={entry.belowMin ? `url(#invLow-${gradId})` : `url(#invOk-${gradId})`} />
                    ))}
                  </Bar>
                  <Bar dataKey="min" name="Mức tối thiểu" fill={CHART_COLORS.amber} fillOpacity={0.75} radius={[0, 6, 6, 0]} maxBarSize={10} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="w-12 text-center">STT</TableHead>
                <TableHead>Mặt hàng</TableHead>
                <TableHead className="text-right">Tồn (đầy / số lượng)</TableHead>
                <TableHead className="text-right">Vỏ rỗng</TableHead>
                <TableHead className="text-right">Mức tối thiểu</TableHead>
                <TableHead>Tình trạng</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.rows.map((row, index) => (
                <TableRow key={row.productId}>
                  <TableCell className="text-center text-xs tabular-nums text-muted-foreground">{index + 1}</TableCell>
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
