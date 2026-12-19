import { Lock } from 'lucide-react'
import type { ReactNode } from 'react'
import { EmptyState } from '../../../shared/components/StateBlocks'
import { Badge, Card, CardContent, CardDescription, CardHeader, CardTitle, StatusBadge, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../../shared/ui'
import { formatDate, formatDateTime, formatVnd } from '../../../shared/utils/format'
import { todayIsoDate } from '../../../shared/utils/date'
import { isOverdue } from '../rules'
import type { CustomerDetail, CustomerOrderShellStatus, DepositItem } from '../types'

const DELIVERY_LABELS = { TAI_CUA_HANG: 'Tại cửa hàng', GIAO_TAN_NOI: 'Giao tận nơi' } as const

function OrderShellBadge({ status }: { status: CustomerOrderShellStatus | null }) {
  if (status === null) return <span className="text-muted-foreground">—</span>
  // MUA_VO = giữ tiền vỏ (mặc định sau khi xác nhận), chưa có mã riêng trong StatusBadge.
  if (status === 'MUA_VO') return <Badge variant="secondary">Giữ tiền vỏ</Badge>
  return <StatusBadge status={status} />
}

function Section({ title, description, children }: { title: string; description?: ReactNode; children: ReactNode }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        {description ? <CardDescription>{description}</CardDescription> : null}
      </CardHeader>
      <CardContent className="px-0 pb-0">{children}</CardContent>
    </Card>
  )
}

/** Lịch sử mua hàng. Chỉ đọc: đơn giá là snapshot lúc tạo đơn (BR-09), không có thao tác sửa giá. */
export function OrdersTab({ customer }: { customer: CustomerDetail }) {
  return (
    <Section
      title="Lịch sử mua hàng"
      description={
        <span className="inline-flex items-start gap-1.5">
          <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          Đơn giá trên mỗi đơn là giá đã chụp lại lúc tạo đơn (BR-09); đổi bảng giá hay giá thỏa thuận sau này không làm đổi đơn cũ. Danh sách lấy trực tiếp từ đơn hàng.
        </span>
      }
    >
      {customer.orders.length === 0 ? (
        <EmptyState title="Chưa có đơn hàng" description="Đơn của khách sẽ xuất hiện ở đây sau khi lập đơn." />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Đơn</TableHead>
              <TableHead>Hàng (đơn giá đã chụp)</TableHead>
              <TableHead>Vỏ</TableHead>
              <TableHead className="text-right">Tiền vỏ</TableHead>
              <TableHead className="text-right">Tổng</TableHead>
              <TableHead className="text-right">Đã trả</TableHead>
              <TableHead className="text-right">Còn nợ</TableHead>
              <TableHead>Trạng thái</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {customer.orders.map((order) => (
              <TableRow key={order.id}>
                <TableCell className="whitespace-nowrap align-top">
                  <p className="font-mono text-xs font-semibold">{order.code}</p>
                  <p className="text-xs text-muted-foreground">{formatDateTime(order.createdAt)}</p>
                  <p className="text-xs text-muted-foreground">{DELIVERY_LABELS[order.deliveryType]}</p>
                </TableCell>
                <TableCell className="min-w-56 align-top">
                  <ul className="space-y-0.5">
                    {order.lines.map((line) => (
                      <li key={`${order.id}-${line.productName}-${line.unitPrice}`} className="text-sm">
                        {line.quantity} × {line.productName} <span className="text-muted-foreground">@ {formatVnd(line.unitPrice)}</span>
                      </li>
                    ))}
                  </ul>
                </TableCell>
                <TableCell className="align-top"><OrderShellBadge status={order.shellStatus} /></TableCell>
                <TableCell className="whitespace-nowrap text-right align-top tabular-nums">
                  {order.shellStatus === null ? (
                    <span className="text-muted-foreground">—</span>
                  ) : (
                    <>
                      {formatVnd(order.shellAmount)}
                      <p className="text-xs text-muted-foreground">Tiền vỏ (nếu có)</p>
                    </>
                  )}
                </TableCell>
                <TableCell className="whitespace-nowrap text-right align-top font-semibold tabular-nums">{formatVnd(order.total)}</TableCell>
                <TableCell className="whitespace-nowrap text-right align-top tabular-nums">{formatVnd(order.paid)}</TableCell>
                <TableCell className="whitespace-nowrap text-right align-top tabular-nums">{order.debt > 0 ? <span className="font-semibold text-destructive">{formatVnd(order.debt)}</span> : <span className="text-muted-foreground">—</span>}</TableCell>
                <TableCell className="align-top"><StatusBadge status={order.status} /></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </Section>
  )
}

export function DebtsTab({ customer }: { customer: CustomerDetail }) {
  const today = todayIsoDate()
  const periodNote =
    customer.group === 'LE'
      ? `Khách LE: thu nợ theo kỳ${customer.credit.collectionPeriodDays ? ` (${customer.credit.collectionPeriodDays} ngày)` : ''}; các đơn nợ trong kỳ được gộp (BR-11).`
      : `Khách QUAN: thu nợ theo từng đơn${customer.credit.paymentDueDays ? `, hạn ${customer.credit.paymentDueDays} ngày/đơn` : ''} (BR-12).`

  return (
    <Section title="Công nợ" description={periodNote}>
      {customer.debts.length === 0 ? (
        <EmptyState title="Không có công nợ" description={customer.credit.allowCredit ? 'Khách đang không nợ khoản nào.' : 'Khách này không được ghi nợ.'} />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{customer.group === 'LE' ? 'Kỳ / đơn' : 'Đơn'}</TableHead>
              <TableHead>Ngày đơn</TableHead>
              <TableHead>Hạn thanh toán</TableHead>
              <TableHead className="text-right">Tổng đơn</TableHead>
              <TableHead className="text-right">Đã trả</TableHead>
              <TableHead className="text-right">Còn nợ</TableHead>
              <TableHead>Tình trạng</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {customer.debts.map((item) => {
              const late = item.remaining > 0 && isOverdue(item.dueDate, today)
              return (
                <TableRow key={item.id}>
                  <TableCell>
                    <p className="text-sm font-semibold">{item.label}</p>
                    <p className="font-mono text-xs text-muted-foreground">{item.orderCode}</p>
                  </TableCell>
                  <TableCell className="whitespace-nowrap">{formatDate(item.orderDate)}</TableCell>
                  <TableCell className="whitespace-nowrap">{formatDate(item.dueDate)}</TableCell>
                  <TableCell className="whitespace-nowrap text-right tabular-nums">{formatVnd(item.amount)}</TableCell>
                  <TableCell className="whitespace-nowrap text-right tabular-nums">{formatVnd(item.paid)}</TableCell>
                  <TableCell className="whitespace-nowrap text-right font-semibold tabular-nums">{formatVnd(item.remaining)}</TableCell>
                  <TableCell>
                    {item.remaining === 0 ? <StatusBadge status="DA_TRA" /> : late ? <Badge variant="destructive">Quá hạn</Badge> : <StatusBadge status={item.paid > 0 ? 'TRA_MOT_PHAN' : 'GHI_NO'} />}
                  </TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      )}
    </Section>
  )
}

export function PaymentsTab({ customer }: { customer: CustomerDetail }) {
  return (
    <Section title="Lịch sử thanh toán" description="Gồm tiền người giao mang về do quản lý xác nhận trên đơn và các lần thu nợ sau đó; chỉ tiền mặt. Thu nợ thực hiện ở trang Công nợ.">
      {customer.payments.length === 0 ? (
        <EmptyState title="Chưa có thanh toán" />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Thời gian</TableHead>
              <TableHead>Gắn với</TableHead>
              <TableHead>Hình thức</TableHead>
              <TableHead>Người thu</TableHead>
              <TableHead className="text-right">Số tiền</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {customer.payments.map((item) => (
              <TableRow key={item.id}>
                <TableCell className="whitespace-nowrap">{formatDateTime(item.paidAt)}</TableCell>
                <TableCell>{item.appliedTo}</TableCell>
                <TableCell>{item.method}</TableCell>
                <TableCell>{item.receivedBy}</TableCell>
                <TableCell className="whitespace-nowrap text-right font-semibold tabular-nums">{formatVnd(item.amount)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </Section>
  )
}

function DepositStatus({ item }: { item: DepositItem }) {
  return <StatusBadge status={item.status} />
}

export function ShellsTab({ customer }: { customer: CustomerDetail }) {
  return (
    <div className="space-y-4">
      <Section title="Vỏ đang mượn" description="Vỏ khách mượn khi quản lý xác nhận “Mượn vỏ” trên đơn (chỉ khách quán). Còn nợ = đã mượn trừ đã trả; không phải tiền cọc.">
        {customer.shellDebts.length === 0 ? (
          <EmptyState title="Không có nợ vỏ" description="Khách không mượn vỏ nào." />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Đơn</TableHead>
                <TableHead>Loại</TableHead>
                <TableHead className="text-right">Đã mượn</TableHead>
                <TableHead className="text-right">Đã trả</TableHead>
                <TableHead className="text-right">Còn nợ</TableHead>
                <TableHead>Mượn từ ngày</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {customer.shellDebts.map((item) => (
                <TableRow key={item.id}>
                  <TableCell className="font-mono text-xs">{item.orderCode}</TableCell>
                  <TableCell>{item.productName}</TableCell>
                  <TableCell className="text-right tabular-nums">{item.borrowedQuantity}</TableCell>
                  <TableCell className="text-right tabular-nums">{item.returnedQuantity}</TableCell>
                  <TableCell className="text-right font-semibold tabular-nums">{item.outstandingQuantity}</TableCell>
                  <TableCell className="whitespace-nowrap">{formatDate(item.since)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Section>

      <Section title="Cọc vỏ (dữ liệu cũ)" description="Đơn mới không tạo cọc vỏ. Cọc cũ chỉ để xem và xử lý hoàn cọc ở trang Vỏ bình.">
        {customer.deposits.length === 0 ? (
          <EmptyState title="Không có cọc vỏ ở đây" description="Cọc vỏ cũ của khách (nếu có) xem ở trang Vỏ bình." />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Loại vỏ</TableHead>
                <TableHead className="text-right">Số vỏ</TableHead>
                <TableHead className="text-right">Tiền cọc</TableHead>
                <TableHead>Ngày đặt</TableHead>
                <TableHead>Trạng thái</TableHead>
                <TableHead>Ngày hoàn</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {customer.deposits.map((item) => (
                <TableRow key={item.id}>
                  <TableCell>{item.containerLabel}</TableCell>
                  <TableCell className="text-right tabular-nums">{item.quantity}</TableCell>
                  <TableCell className="whitespace-nowrap text-right font-semibold tabular-nums">{formatVnd(item.amount)}</TableCell>
                  <TableCell className="whitespace-nowrap">{formatDate(item.paidAt)}</TableCell>
                  <TableCell><DepositStatus item={item} /></TableCell>
                  <TableCell className="whitespace-nowrap">{formatDate(item.refundedAt)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Section>
    </div>
  )
}
