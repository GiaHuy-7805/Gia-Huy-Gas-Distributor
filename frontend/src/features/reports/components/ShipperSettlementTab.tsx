import { Banknote, ChevronDown, ChevronRight, Container, Printer, Truck, TriangleAlert } from 'lucide-react'
import { Fragment, useCallback, useState } from 'react'
import { Link } from 'react-router-dom'
import { EmptyState, ErrorState, LoadingBlock } from '../../../shared/components/StateBlocks'
import { orderDetailPath } from '../../../shared/config/paths'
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
  StatusBadge,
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
import type { ShipperSettlementReport } from '../types'
import { ExportCsvButton, Kpi } from './ReportParts'

function csvRows(report: ShipperSettlementReport) {
  return [
    ['Bảng chốt giao nhận cuối ngày theo người giao hàng'],
    ['Ngày chốt', formatDate(report.date)],
    [],
    ['STT', 'Người giao', 'SĐT', 'Tổng đơn', 'Hoàn thành', 'Nháp chờ đối soát', 'Tiền mặt thu (VND)', 'Chi trả khách (VND)', 'Tiền mặt nộp két (VND)', 'Ghi nợ (VND)', 'Vỏ 12kg thu về', 'Vỏ 45kg thu về', 'Vỏ 12kg nợ', 'Vỏ 45kg nợ'],
    ...report.shippers.map((s, idx) => [
      idx + 1,
      s.shipperName,
      s.shipperPhone,
      s.totalOrders,
      s.completedOrders,
      s.draftOrders,
      s.cashCollected,
      s.storePayoutTotal,
      s.netCashToSubmit,
      s.debtCreated,
      s.shellsReturned12,
      s.shellsReturned45,
      s.shellsBorrowed12,
      s.shellsBorrowed45,
    ]),
  ]
}

export function ShipperSettlementTab() {
  const [date, setDate] = useState(todayIsoDate)
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set())
  const load = useCallback(() => reportService.shipperSettlement(date), [date])
  const { status, data, error, reload } = useAsyncResource(load)

  const toggle = (id: string) =>
    setExpanded((cur) => {
      const next = new Set(cur)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  return (
    <div className="space-y-4" aria-busy={status === 'loading'}>
      <div className="flex flex-wrap items-end justify-between gap-3 rounded-xl border border-border/80 bg-card p-3.5 shadow-xs">
        <div className="flex flex-wrap items-end gap-3">
          <div className="space-y-1">
            <Label htmlFor="settlement-date" className="text-xs font-medium text-muted-foreground">Ngày chốt giao nhận</Label>
            <Input
              id="settlement-date"
              type="date"
              value={date}
              max={todayIsoDate()}
              onChange={(e) => setDate(e.target.value)}
              className="w-44"
            />
          </div>
          <Button type="button" variant="outline" size="sm" onClick={() => setDate(todayIsoDate())}>
            Hôm nay
          </Button>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="outline" size="sm" onClick={() => window.print()}>
            <Printer className="h-3.5 w-3.5" aria-hidden="true" /> In bảng chốt ca
          </Button>
          {data ? (
            <ExportCsvButton
              fileName={`chot-giao-nhan_${data.date}.csv`}
              buildRows={() => csvRows(data)}
            />
          ) : null}
        </div>
      </div>

      {!data ? (
        status === 'error' ? <Card><ErrorState error={error} onRetry={reload} /></Card> : <Card><LoadingBlock label="Đang tổng hợp bảng chốt giao nhận…" /></Card>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Kpi icon={Truck} label="Đơn giao tận nơi" value={formatQuantity(data.totalOrders)}>
              {data.shippers.length} người giao có chuyến trong ngày
            </Kpi>
            <Kpi icon={Banknote} label="Tiền mặt phải nộp két" value={formatVnd(data.totalNetCashToSubmit)}>
              Đã trừ khoản chi thu mua vỏ trả khách
            </Kpi>
            <Kpi icon={Container} label="Vỏ thu về kho" value={`${formatQuantity(data.totalShellsReturned12)} vỏ 12kg · ${formatQuantity(data.totalShellsReturned45)} vỏ 45kg`}>
              Tổng vỏ đổi + thu mua từ các chuyến giao
            </Kpi>
            <Kpi
              icon={TriangleAlert}
              label="Đơn nháp chưa đối soát"
              value={formatQuantity(data.pendingDrafts)}
              tone={data.pendingDrafts > 0 ? 'warning' : undefined}
            >
              {data.pendingDrafts > 0 ? 'Cần xác nhận tiền & vỏ trước khi khóa ca' : 'Đã đối soát xong toàn bộ chuyến'}
            </Kpi>
          </div>

          <Card className="overflow-hidden">
            <CardHeader>
              <CardTitle>Đối soát theo từng người giao — {formatDate(data.date)}</CardTitle>
              <CardDescription>
                Bấm vào mũi tên bên trái mỗi người giao để xem chi tiết từng đơn hàng, số tiền thu và số vỏ mang về.
              </CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              {data.shippers.length === 0 ? (
                <EmptyState
                  icon={Truck}
                  title="Chưa có chuyến giao tận nơi trong ngày này"
                  description="Các đơn giao tận nơi có gán người giao sẽ tự động tổng hợp tại đây."
                />
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow className="hover:bg-transparent">
                      <TableHead className="w-10"><span className="sr-only">Mở</span></TableHead>
                      <TableHead className="w-12 text-center">STT</TableHead>
                      <TableHead>Người giao</TableHead>
                      <TableHead className="text-right">Chuyến giao</TableHead>
                      <TableHead className="text-right">Tiền nộp két</TableHead>
                      <TableHead className="text-right">Ghi nợ</TableHead>
                      <TableHead>Vỏ thu về / mượn</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.shippers.map((s, idx) => {
                      const open = expanded.has(s.shipperId)
                      return (
                        <Fragment key={s.shipperId}>
                          <TableRow className="cursor-pointer" onClick={() => toggle(s.shipperId)}>
                            <TableCell>
                              <button
                                type="button"
                                aria-expanded={open}
                                aria-label={`${open ? 'Thu gọn' : 'Xem'} đơn của ${s.shipperName}`}
                                className="rounded p-1 text-muted-foreground hover:bg-muted"
                              >
                                {open ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                              </button>
                            </TableCell>
                            <TableCell className="text-center text-xs tabular-nums text-muted-foreground">{idx + 1}</TableCell>
                            <TableCell>
                              <div className="flex items-center gap-2">
                                <span className="font-semibold text-foreground">{s.shipperName}</span>
                                {s.draftOrders > 0 ? <Badge variant="warning">{s.draftOrders} chờ xác nhận</Badge> : <Badge variant="success">Đủ đối soát</Badge>}
                              </div>
                              {s.shipperPhone ? <span className="text-xs tabular-nums text-muted-foreground">{s.shipperPhone}</span> : null}
                            </TableCell>
                            <TableCell className="whitespace-nowrap text-right tabular-nums">
                              <span className="font-semibold">{s.completedOrders}/{s.totalOrders}</span>
                              <span className="block text-xs text-muted-foreground">hoàn thành</span>
                            </TableCell>
                            <TableCell className="whitespace-nowrap text-right tabular-nums">
                              <span className="font-bold text-primary">{formatVnd(s.netCashToSubmit)}</span>
                              {s.storePayoutTotal > 0 ? (
                                <span className="block text-xs text-warning">Chi thu vỏ: -{formatVnd(s.storePayoutTotal)}</span>
                              ) : null}
                            </TableCell>
                            <TableCell className="whitespace-nowrap text-right tabular-nums">
                              {s.debtCreated > 0 ? <span className="font-semibold text-status-credit">{formatVnd(s.debtCreated)}</span> : <span className="text-muted-foreground">0đ</span>}
                            </TableCell>
                            <TableCell>
                              <div className="space-y-0.5 text-xs">
                                <p>
                                  Thu về: <strong className="text-foreground">{s.shellsReturned12}</strong> (12kg) · <strong className="text-foreground">{s.shellsReturned45}</strong> (45kg)
                                </p>
                                {(s.shellsBorrowed12 + s.shellsBorrowed45) > 0 ? (
                                  <p className="font-medium text-warning">
                                    Khách mượn: {s.shellsBorrowed12} (12kg) · {s.shellsBorrowed45} (45kg)
                                  </p>
                                ) : null}
                              </div>
                            </TableCell>
                          </TableRow>
                          {open ? (
                            <TableRow className="bg-muted/30 hover:bg-muted/30">
                              <TableCell />
                              <TableCell colSpan={6} className="p-3">
                                <div className="overflow-hidden rounded-lg border bg-card">
                                  <Table>
                                    <TableHeader>
                                      <TableRow className="hover:bg-transparent">
                                        <TableHead>Mã đơn</TableHead>
                                        <TableHead>Khách hàng</TableHead>
                                        <TableHead>Trạng thái</TableHead>
                                        <TableHead className="text-right">Tổng đơn</TableHead>
                                        <TableHead className="text-right">Tiền mặt</TableHead>
                                        <TableHead className="text-right">Còn nợ</TableHead>
                                        <TableHead className="text-right">Vỏ về / Mượn</TableHead>
                                      </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                      {s.orders.map((o) => (
                                        <TableRow key={o.orderId}>
                                          <TableCell>
                                            <Link to={orderDetailPath(o.orderId)} className="font-mono text-xs font-bold text-primary hover:underline">
                                              {o.orderCode}
                                            </Link>
                                          </TableCell>
                                          <TableCell className="font-medium">{o.customerName}</TableCell>
                                          <TableCell><StatusBadge status={o.status} /></TableCell>
                                          <TableCell className="text-right tabular-nums">{formatVnd(o.totalAmount)}</TableCell>
                                          <TableCell className="text-right font-semibold tabular-nums text-primary">{formatVnd(o.paidAmount)}</TableCell>
                                          <TableCell className="text-right tabular-nums">{o.debtAmount > 0 ? <span className="font-semibold text-status-credit">{formatVnd(o.debtAmount)}</span> : '0đ'}</TableCell>
                                          <TableCell className="text-right tabular-nums">{o.shellsReturned} / {o.shellsBorrowed}</TableCell>
                                        </TableRow>
                                      ))}
                                    </TableBody>
                                  </Table>
                                </div>
                              </TableCell>
                            </TableRow>
                          ) : null}
                        </Fragment>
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
