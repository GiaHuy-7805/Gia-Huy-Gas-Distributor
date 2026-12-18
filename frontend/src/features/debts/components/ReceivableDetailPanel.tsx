import { CalendarClock, Wallet, X } from 'lucide-react'
import { Link } from 'react-router-dom'
import { EmptyState, ErrorState, LoadingBlock } from '../../../shared/components/StateBlocks'
import { ROUTE_PATHS } from '../../../shared/config/paths'
import type { AsyncResource } from '../../../shared/hooks/useAsyncResource'
import { Button, Card, CardContent, CardHeader, CardTitle, StatusBadge, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../../shared/ui'
import { formatDate, formatVnd } from '../../../shared/utils/format'
import type { ReceivableDetail } from '../types'

interface ReceivableDetailPanelProps {
  resource: AsyncResource<ReceivableDetail | null>
  canCollect: boolean
  onCollect: (detail: ReceivableDetail) => void
  onClose: () => void
}

const DELIVERY_LABELS = { TAI_CUA_HANG: 'Tại cửa hàng', GIAO_TAN_NOI: 'Giao tận nơi' } as const

/** Chi tiết một khoản nợ: LE hiện các đơn gộp trong kỳ (BR-11), QUAN hiện đơn và hạn riêng (BR-12), kèm lịch sử thu. */
export function ReceivableDetailPanel({ resource, canCollect, onCollect, onClose }: ReceivableDetailPanelProps) {
  const detail = resource.data
  if (!detail) {
    return (
      <Card>
        {resource.status === 'error' ? <ErrorState error={resource.error} onRetry={resource.reload} /> : <LoadingBlock label="Đang tải chi tiết khoản nợ…" />}
      </Card>
    )
  }

  const paidPercent = detail.totalAmount > 0 ? Math.round((detail.paidAmount / detail.totalAmount) * 100) : 0

  return (
    <Card aria-label={`Chi tiết khoản nợ ${detail.label}`} aria-busy={resource.status === 'loading'}>
      <CardHeader className="flex-row items-start justify-between gap-3 space-y-0">
        <div className="min-w-0 space-y-1">
          <CardTitle className="flex flex-wrap items-center gap-2">
            {detail.label}
            <StatusBadge status={detail.status} />
          </CardTitle>
          <p className="text-sm text-muted-foreground">
            <Link to={ROUTE_PATHS.customerDetail(detail.customerId)} className="font-semibold text-primary hover:underline">{detail.customerName}</Link>{' '}
            · <StatusBadge status={detail.group} />
          </p>
        </div>
        <Button variant="ghost" size="icon" onClick={onClose} aria-label="Đóng chi tiết"><X className="h-4 w-4" aria-hidden="true" /></Button>
      </CardHeader>
      <CardContent className="space-y-5">
        <dl className="grid grid-cols-2 gap-3 text-sm">
          <div><dt className="text-muted-foreground">Tổng phải thu</dt><dd className="font-bold tabular-nums">{formatVnd(detail.totalAmount)}</dd></div>
          <div><dt className="text-muted-foreground">Đã thu</dt><dd className="font-bold tabular-nums text-success">{formatVnd(detail.paidAmount)}</dd></div>
          <div><dt className="text-muted-foreground">Còn lại</dt><dd className="font-bold tabular-nums">{formatVnd(detail.remaining)}</dd></div>
          <div>
            <dt className="text-muted-foreground">Hạn thanh toán</dt>
            <dd className="font-bold">{formatDate(detail.dueDate)}</dd>
          </div>
        </dl>

        <div>
          <div className="h-2 overflow-hidden rounded-full bg-secondary" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={paidPercent} aria-label="Tỷ lệ đã thu">
            <div className="h-full bg-primary" style={{ width: `${paidPercent}%` }} />
          </div>
          <p className="mt-1 text-xs text-muted-foreground">Đã thu {paidPercent}%</p>
        </div>

        <p className="flex items-start gap-2 text-sm text-muted-foreground">
          <CalendarClock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          {detail.kind === 'PERIOD'
            ? `Khách lẻ thu nợ theo kỳ${detail.termDays ? ` ${detail.termDays} ngày` : ''}${detail.periodStart ? `, bắt đầu ${formatDate(detail.periodStart)}` : ''}; các đơn nợ trong kỳ được gộp lại (BR-11).`
            : `Khách quán thu nợ theo từng đơn${detail.termDays ? `, hạn ${detail.termDays} ngày kể từ ngày quản lý xác nhận tiền` : ''} (BR-12).`}
        </p>

        {canCollect && detail.remaining > 0 ? (
          <Button className="w-full" onClick={() => onCollect(detail)}><Wallet className="h-4 w-4" aria-hidden="true" /> Ghi nhận thanh toán</Button>
        ) : null}

        <section aria-labelledby="orders-heading" className="space-y-2">
          <h3 id="orders-heading" className="text-sm font-semibold">{detail.kind === 'PERIOD' ? `Đơn nợ gộp trong kỳ (${detail.orders.length})` : 'Đơn'}</h3>
          <div className="overflow-x-auto rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow><TableHead>Đơn</TableHead><TableHead>Ngày</TableHead><TableHead>Giao</TableHead><TableHead className="text-right">Tổng đơn</TableHead><TableHead className="text-right">Còn nợ</TableHead></TableRow>
              </TableHeader>
              <TableBody>
                {detail.orders.map((order) => (
                  <TableRow key={order.orderId}>
                    <TableCell className="font-mono text-xs">{order.orderCode}</TableCell>
                    <TableCell className="whitespace-nowrap">{formatDate(order.orderDate)}</TableCell>
                    <TableCell>{DELIVERY_LABELS[order.deliveryType]}{order.shipperName ? <p className="text-xs text-muted-foreground">{order.shipperName}</p> : null}</TableCell>
                    <TableCell className="whitespace-nowrap text-right tabular-nums">{formatVnd(order.amount)}</TableCell>
                    <TableCell className="whitespace-nowrap text-right font-semibold tabular-nums">{formatVnd(order.remaining)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </section>

        <section aria-labelledby="payments-heading" className="space-y-2">
          <h3 id="payments-heading" className="text-sm font-semibold">Lịch sử thanh toán ({detail.payments.length})</h3>
          {detail.payments.length === 0 ? (
            <EmptyState title="Chưa có thanh toán" description="Các khoản thu sẽ hiện ở đây ngay sau khi ghi nhận." />
          ) : (
            <div className="overflow-x-auto rounded-lg border">
              <Table>
                <TableHeader>
                  <TableRow><TableHead>Ngày thu</TableHead><TableHead>Đơn</TableHead><TableHead>Hình thức</TableHead><TableHead>Người thu</TableHead><TableHead className="text-right">Số tiền</TableHead></TableRow>
                </TableHeader>
                <TableBody>
                  {[...detail.payments].sort((a, b) => b.recordedAt.localeCompare(a.recordedAt)).map((payment) => (
                    <TableRow key={payment.id}>
                      <TableCell className="whitespace-nowrap">{formatDate(payment.paidAt)}</TableCell>
                      <TableCell className="font-mono text-xs">{payment.orderCode}</TableCell>
                      <TableCell>{payment.methodName}<p className="text-xs text-muted-foreground">{payment.isDebtCollection ? 'Thu nợ' : 'Thu khi giao (quản lý xác nhận)'}</p>{payment.note ? <p className="text-xs text-muted-foreground">{payment.note}</p> : null}</TableCell>
                      <TableCell>{payment.receivedBy}</TableCell>
                      <TableCell className="whitespace-nowrap text-right font-semibold tabular-nums">{formatVnd(payment.amount)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </section>
      </CardContent>
    </Card>
  )
}
