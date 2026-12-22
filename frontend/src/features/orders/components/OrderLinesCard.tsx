import { formatQuantity, formatVnd } from '../../../shared/utils/format'
import { Card, CardContent, CardDescription, CardHeader, CardTitle, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../../shared/ui'
import { BUYBACK_CONDITION_LABELS, SHELL_SIZE_LABELS } from '../lib/shellPricing'
import type { OrderDetail } from '../types'

const PRICE_SOURCE_LABEL = { GIA_MAC_DINH: 'Giá mặc định', GIA_THOA_THUAN: 'Giá thỏa thuận' } as const

function TotalRow({ label, hint, value, strong }: { label: string; hint?: string; value: string; strong?: boolean }) {
  return (
    <div className={strong ? 'flex items-baseline justify-between gap-4 border-t pt-3 text-base font-bold' : 'flex items-baseline justify-between gap-4 text-sm'}>
      <dt className={strong ? undefined : 'text-muted-foreground'}>
        {label}
        {hint ? <span className="block text-xs font-normal text-muted-foreground">{hint}</span> : null}
      </dt>
      <dd className="whitespace-nowrap tabular-nums">{value}</dd>
    </div>
  )
}

export function OrderLinesCard({ order }: { order: OrderDetail }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Hàng hóa</CardTitle>
        <CardDescription>Đơn giá là giá đã chụp lúc tạo đơn; đổi bảng giá sau này không làm đổi đơn này.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4 p-0">
        <Table className="min-w-[640px]">
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead>Sản phẩm</TableHead>
              <TableHead className="text-right">SL</TableHead>
              <TableHead className="text-right">Đơn giá</TableHead>
              <TableHead>Vỏ</TableHead>
              <TableHead className="text-right">Thành tiền</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {order.lines.map((line) => (
              <TableRow key={line.id}>
                <TableCell>
                  <p className="font-medium">{line.productName}</p>
                  <p className="text-xs text-muted-foreground">{line.categoryName}</p>
                </TableCell>
                <TableCell className="text-right tabular-nums">{formatQuantity(line.quantity)}</TableCell>
                <TableCell className="text-right tabular-nums">
                  {formatVnd(line.unitPrice)}
                  <p className="text-xs text-muted-foreground">{PRICE_SOURCE_LABEL[line.priceSource]}</p>
                </TableCell>
                <TableCell>{line.shell ? <span className="text-sm">{SHELL_SIZE_LABELS[line.shell.size]}</span> : <span className="text-muted-foreground">—</span>}</TableCell>
                <TableCell className="text-right font-medium tabular-nums">{formatVnd(line.lineAmount)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        <dl className="ml-auto w-full max-w-sm space-y-2 px-5 pb-5">
          <TotalRow label="Tiền hàng" value={formatVnd(order.subtotalAmount)} />
          {order.discountAmount > 0 ? <TotalRow label="Giảm giá" value={`−${formatVnd(order.discountAmount)}`} /> : null}
          {order.shellChargeAmount > 0 ? <TotalRow label="Tiền vỏ (nếu có)" hint="Chỉ thu khi khách thật sự mua thêm bình kèm vỏ" value={formatVnd(order.shellChargeAmount)} /> : null}
          {order.shellAdjustments.map((item) => (
            <TotalRow
              key={item.id}
              label={item.kind === 'BO_TIEN_VO' ? 'Bỏ tiền vỏ (khách đã có vỏ)' : item.kind === 'THEM_TIEN_VO' ? 'Thêm tiền vỏ khách mua' : `Thu vỏ mới${item.condition ? ` · ${BUYBACK_CONDITION_LABELS[item.condition].toLowerCase()}` : ''}`}
              value={`−${formatVnd(-item.amount)}`}
            />
          ))}
          <TotalRow strong label="Tổng phải thu" value={formatVnd(order.totalAmount)} />
        </dl>
      </CardContent>
    </Card>
  )
}
