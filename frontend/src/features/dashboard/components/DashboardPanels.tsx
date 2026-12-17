import { formatDate, formatQuantity, formatTime, formatVnd } from '../../../shared/utils/format'
import { cn, StatusBadge, Table, TableBody, TableCell, TableHead, TableHeader, TableRow, Badge } from '../../../shared/ui'
import type {
  BorrowedShellItem, DueDebtItem, LowStockItem, RecentOrderItem, ShipperOrderItem, TodayCustomerItem,
} from '../types'
import { describeDueDate } from '../utils/dates'
import { DashboardPanel } from './DashboardPanel'

interface PanelProps<T> {
  /** `null`: đang tải. */
  items: readonly T[] | null
  viewAll?: { to: string; label: string }
}

const money = 'text-right tabular-nums'

export function LowStockPanel({ items, viewAll }: PanelProps<LowStockItem>) {
  return (
    <DashboardPanel
      title="Cảnh báo tồn kho thấp"
      {...(viewAll ? { viewAll } : {})}
      loading={items === null}
      empty={items?.length === 0}
      emptyText="Không có mặt hàng nào dưới mức tồn tối thiểu."
    >
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="px-2">Sản phẩm</TableHead>
            <TableHead className={cn('px-2', money)}>Tồn</TableHead>
            <TableHead className={cn('px-2', money)}>Tối thiểu</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {items?.map((item) => (
            <TableRow key={item.productId}>
              <TableCell className="px-2">{item.name}</TableCell>
              <TableCell className={cn('px-2', money)}><Badge variant="warning">{formatQuantity(item.stock)}</Badge></TableCell>
              <TableCell className={cn('px-2', money)}>{formatQuantity(item.minimum)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </DashboardPanel>
  )
}

/** `today`: ngày hiện tại theo số liệu (`meta.asOf`), để nhãn hạn không phụ thuộc đồng hồ máy. */
export function DueDebtsPanel({ items, viewAll, today }: PanelProps<DueDebtItem> & { today: string }) {
  return (
    <DashboardPanel
      title="Nợ đến hạn"
      {...(viewAll ? { viewAll } : {})}
      loading={items === null}
      empty={items?.length === 0}
      emptyText="Không có khoản nợ nào đến hạn hoặc quá hạn."
    >
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="px-2">Khách</TableHead>
            <TableHead className="px-2">Hạn</TableHead>
            <TableHead className={cn('px-2', money)}>Số tiền</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {items?.map((item) => {
            const overdue = item.dueDate < today
            return (
              <TableRow key={`${item.customerId}-${item.dueDate}`}>
                <TableCell className="px-2">{item.customerName}</TableCell>
                <TableCell className={cn('px-2', overdue && 'font-semibold text-destructive')}>{describeDueDate(item.dueDate, today)}</TableCell>
                <TableCell className={cn('px-2', money)}>{formatVnd(item.amount)}</TableCell>
              </TableRow>
            )
          })}
        </TableBody>
      </Table>
    </DashboardPanel>
  )
}

export function BorrowedShellsPanel({ items, viewAll }: PanelProps<BorrowedShellItem>) {
  return (
    <DashboardPanel
      title="Vỏ đang mượn chưa thu hồi"
      {...(viewAll ? { viewAll } : {})}
      loading={items === null}
      empty={items?.length === 0}
      emptyText="Không có khách nào đang mượn vỏ."
    >
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="px-2">Khách</TableHead>
            <TableHead className={cn('px-2', money)}>Số vỏ</TableHead>
            <TableHead className={cn('px-2', money)}>Từ ngày</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {items?.map((item) => (
            <TableRow key={item.customerId}>
              <TableCell className="px-2">{item.customerName}</TableCell>
              <TableCell className={cn('px-2', money)}>{formatQuantity(item.shellCount)}</TableCell>
              <TableCell className={cn('px-2', money)}>{formatDate(`${item.since}T00:00:00+07:00`)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </DashboardPanel>
  )
}

export function RecentOrdersPanel({ items, viewAll }: PanelProps<RecentOrderItem>) {
  return (
    <DashboardPanel
      title="Đơn gần đây"
      {...(viewAll ? { viewAll } : {})}
      loading={items === null}
      empty={items?.length === 0}
      emptyText="Chưa có đơn hàng nào."
    >
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="px-2">Mã</TableHead>
            <TableHead className="px-2">Khách</TableHead>
            <TableHead className="px-2">Trạng thái</TableHead>
            <TableHead className={cn('px-2', money)}>Tiền</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {items?.map((item) => (
            <TableRow key={item.orderId}>
              <TableCell className="px-2 font-medium">{item.code}</TableCell>
              <TableCell className="px-2">{item.customerName}</TableCell>
              <TableCell className="px-2"><StatusBadge status={item.status} /></TableCell>
              <TableCell className={cn('px-2', money)}>{formatVnd(item.totalAmount)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </DashboardPanel>
  )
}

export function TodayCustomersPanel({ items, viewAll }: PanelProps<TodayCustomerItem>) {
  return (
    <DashboardPanel
      title="Khách hôm nay"
      {...(viewAll ? { viewAll } : {})}
      loading={items === null}
      empty={items?.length === 0}
      emptyText="Hôm nay chưa có khách nào mua hàng."
    >
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="px-2">Khách</TableHead>
            <TableHead className={cn('px-2', money)}>Số đơn</TableHead>
            <TableHead className={cn('px-2', money)}>Gần nhất</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {items?.map((item) => (
            <TableRow key={item.customerId}>
              <TableCell className="px-2"><span className="mr-2">{item.customerName}</span><StatusBadge status={item.group} /></TableCell>
              <TableCell className={cn('px-2', money)}>{formatQuantity(item.orderCount)}</TableCell>
              <TableCell className={cn('px-2', money)}>{formatTime(item.lastOrderAt)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </DashboardPanel>
  )
}

export function ShipperOrdersPanel({ items }: Omit<PanelProps<ShipperOrderItem>, 'viewAll'>) {
  return (
    <DashboardPanel
      title="Đơn của tôi hôm nay"
      loading={items === null}
      empty={items?.length === 0}
      emptyText="Hôm nay bạn chưa có đơn nào được giao."
    >
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="px-2">Mã</TableHead>
            <TableHead className="px-2">Khách</TableHead>
            <TableHead className={cn('px-2', money)}>Giờ</TableHead>
            <TableHead className={cn('px-2', money)}>Đã thu</TableHead>
            <TableHead className={cn('px-2', money)}>Vỏ thu hồi</TableHead>
            <TableHead className="px-2">Trạng thái</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {items?.map((item) => (
            <TableRow key={item.orderId}>
              <TableCell className="px-2 font-medium">{item.code}</TableCell>
              <TableCell className="px-2">{item.customerName}</TableCell>
              <TableCell className={cn('px-2', money)}>{formatTime(item.createdAt)}</TableCell>
              <TableCell className={cn('px-2', money)}>{formatVnd(item.collectedAmount)}</TableCell>
              <TableCell className={cn('px-2', money)}>{formatQuantity(item.shellsReturned)}</TableCell>
              <TableCell className="px-2"><StatusBadge status={item.status} /></TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </DashboardPanel>
  )
}
