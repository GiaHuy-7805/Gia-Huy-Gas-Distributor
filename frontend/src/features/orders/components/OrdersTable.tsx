import { ArrowDown, ArrowUp, ChevronsUpDown, CircleCheck, Printer } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { orderDetailPath } from '../../../shared/config/paths'
import { formatVnd } from '../../../shared/utils/format'
import { Button, cn, StatusBadge, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../../shared/ui'
import { pendingLabelOf } from '../lib/orderActions'
import type { OrderListQuery, OrderSortField, OrderSummary } from '../types'
import { RowMenu, type RowMenuItem } from './RowMenu'
import { ShellStatusBadge } from './ShellStatusBadge'

export type OrderRowAction = 'confirm' | 'view' | 'edit' | 'print' | 'delete'

interface ColumnProps {
  field: OrderSortField
  label: string
  query: OrderListQuery
  onSort: (field: OrderSortField) => void
  align?: 'right'
}

function SortableHead({ field, label, query, onSort, align }: ColumnProps) {
  const active = query.sortBy === field
  const Icon = !active ? ChevronsUpDown : query.sortDir === 'asc' ? ArrowUp : ArrowDown
  return (
    <TableHead aria-sort={!active ? 'none' : query.sortDir === 'asc' ? 'ascending' : 'descending'} className={align === 'right' ? 'text-right' : undefined}>
      <button
        type="button"
        onClick={() => onSort(field)}
        className={cn('inline-flex items-center gap-1 rounded-sm uppercase tracking-wide hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring', active && 'text-foreground')}
      >
        {label}
        <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
    </TableHead>
  )
}

interface OrdersTableProps {
  orders: readonly OrderSummary[]
  query: OrderListQuery
  onSort: (field: OrderSortField) => void
  showPayments: boolean
  refreshing: boolean
  onAction: (action: OrderRowAction, order: OrderSummary) => void
}

export function OrdersTable({ orders, query, onSort, showPayments, refreshing, onAction }: OrdersTableProps) {
  const navigate = useNavigate()
  const sortProps = { query, onSort }
  const menuOf = (order: OrderSummary): RowMenuItem[] => {
    const item = (label: string, action: OrderRowAction, destructive?: boolean) => ({ label, destructive, onSelect: () => onAction(action, order) })
    const view = item('Xem', 'view')
    return order.status === 'NHAP'
      ? [view, item('Sửa', 'edit'), item('Xóa', 'delete', true)]
      : [view]
  }
  return (
    <div className={cn('transition-opacity duration-normal', refreshing && 'opacity-60')} aria-busy={refreshing}>
      <Table className="min-w-[1100px]">
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <SortableHead field="code" label="Mã đơn" {...sortProps} />
            <SortableHead field="customer" label="Khách hàng" {...sortProps} />
            <TableHead>Hàng hóa</TableHead>
            <SortableHead field="totalAmount" label="Tổng tiền" align="right" {...sortProps} />
            {showPayments ? <SortableHead field="paidAmount" label="Đã thu" align="right" {...sortProps} /> : null}
            {showPayments ? <SortableHead field="debtAmount" label="Còn nợ" align="right" {...sortProps} /> : null}
            <TableHead>Người giao</TableHead>
            <TableHead>Đơn</TableHead>
            <TableHead><span className="sr-only">Xác nhận</span></TableHead>
            <TableHead><span className="sr-only">Menu</span></TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {orders.map((order) => (
            <TableRow
              key={order.id}
              className={cn('cursor-pointer', order.status === 'HUY' && 'text-muted-foreground')}
              onClick={(event) => {
                // Nút, liên kết và menu (vẽ qua portal) tự xử lý; bấm chỗ còn lại của dòng là Xem.
                const target = event.target as HTMLElement
                if (event.currentTarget.contains(target) && !target.closest('a,button')) navigate(orderDetailPath(order.id))
              }}
            >
              <TableCell>
                <Link to={orderDetailPath(order.id)} className="whitespace-nowrap font-mono text-xs font-semibold text-primary underline-offset-4 hover:underline focus-visible:rounded-sm">
                  {order.code}
                </Link>
                {order.supplementOf ? <p className="whitespace-nowrap text-xs text-muted-foreground">Bổ sung cho #{order.supplementOf.invoiceNumber}</p> : null}
              </TableCell>
              <TableCell className="min-w-48">
                <p className="whitespace-nowrap font-medium text-foreground">{order.customer.name}</p>
                <span className="text-xs text-muted-foreground">{order.customer.phone}</span>
              </TableCell>
              <TableCell className="min-w-56 max-w-72">
                <p className="line-clamp-2 text-sm">{order.itemsSummary}</p>
                {order.shellStatus ? (
                  <div className="mt-1 flex gap-1">
                    <ShellStatusBadge status={order.shellStatus} />
                    {order.shellOutstanding ? <span className="whitespace-nowrap text-xs font-semibold text-status-credit">còn nợ {order.shellOutstanding} vỏ</span> : null}
                  </div>
                ) : null}
              </TableCell>
              <TableCell className="whitespace-nowrap text-right font-semibold tabular-nums">{formatVnd(order.totalAmount)}</TableCell>
              {showPayments ? <TableCell className="whitespace-nowrap text-right tabular-nums">{formatVnd(order.paidAmount)}</TableCell> : null}
              {showPayments ? (
                <TableCell className={cn('whitespace-nowrap text-right tabular-nums', order.debtAmount > 0 && 'font-semibold text-status-credit')}>{formatVnd(order.debtAmount)}</TableCell>
              ) : null}
              <TableCell className="whitespace-nowrap">
                {order.shipper ? order.shipper.fullName : order.fulfillment === 'GIAO_TAN_NOI' ? <span className="text-destructive">Chưa gán người giao</span> : <span className="text-muted-foreground">Tại cửa hàng</span>}
              </TableCell>
              <TableCell>
                <StatusBadge status={order.status} />
                {pendingLabelOf(order) ? <p className="mt-1 whitespace-nowrap text-xs text-muted-foreground">{pendingLabelOf(order)}</p> : null}
              </TableCell>
              <TableCell className="text-right">
                {order.status === 'NHAP' ? (
                  <div className="flex justify-end gap-2">
                    <Button variant="outline" size="sm" className="whitespace-nowrap" aria-label={`In hóa đơn tạm tính ${order.code}`} onClick={() => onAction('print', order)}>
                      <Printer className="h-3.5 w-3.5" aria-hidden="true" />In
                    </Button>
                    <Button size="sm" className="whitespace-nowrap" aria-label={`Xác nhận đơn ${order.code}`} onClick={() => onAction('confirm', order)}>
                      <CircleCheck className="h-3.5 w-3.5" aria-hidden="true" />Xác nhận
                    </Button>
                  </div>
                ) : null}
              </TableCell>
              <TableCell className="text-right"><RowMenu items={menuOf(order)} /></TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}

export function OrdersTableSkeleton({ rows = 8 }: { rows?: number }) {
  return (
    <div role="status" aria-label="Đang tải danh sách đơn hàng" className="divide-y">
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className="flex items-center gap-4 px-4 py-4">
          <div className="h-4 w-28 animate-pulse rounded bg-muted" />
          <div className="h-4 w-32 animate-pulse rounded bg-muted" />
          <div className="h-4 flex-1 animate-pulse rounded bg-muted" />
        </div>
      ))}
    </div>
  )
}
