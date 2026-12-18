import { ArrowDown, ArrowUp, ChevronsUpDown } from 'lucide-react'
import { Link } from 'react-router-dom'
import { orderDetailPath } from '../../../shared/config/paths'
import { formatDateTime, formatVnd } from '../../../shared/utils/format'
import { cn, StatusBadge, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../../shared/ui'
import { pendingLabelOf } from '../lib/orderActions'
import type { OrderListQuery, OrderSortField, OrderSummary } from '../types'
import { OrderRowActions, type OrderRowAction } from './OrderRowActions'
import { ShellStatusBadge } from './ShellStatusBadge'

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
  /** Có truyền thì hiện cột Thao tác (chỉ chủ cửa hàng và quản lý). */
  onAction?: (action: OrderRowAction, order: OrderSummary) => void
}

export function OrdersTable({ orders, query, onSort, showPayments, refreshing, onAction }: OrdersTableProps) {
  const sortProps = { query, onSort }
  return (
    <div className={cn('transition-opacity duration-normal', refreshing && 'opacity-60')} aria-busy={refreshing}>
      <Table className={onAction ? 'min-w-[1700px]' : 'min-w-[1400px]'}>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <SortableHead field="code" label="Mã đơn" {...sortProps} />
            <SortableHead field="createdAt" label="Thời gian" {...sortProps} />
            <SortableHead field="customer" label="Khách hàng" {...sortProps} />
            <TableHead>Hàng hóa</TableHead>
            <SortableHead field="totalAmount" label="Tổng tiền" align="right" {...sortProps} />
            {showPayments ? <SortableHead field="paidAmount" label="Đã thu" align="right" {...sortProps} /> : null}
            {showPayments ? <SortableHead field="debtAmount" label="Còn nợ" align="right" {...sortProps} /> : null}
            <TableHead>Người bán</TableHead>
            <TableHead>Người giao</TableHead>
            <TableHead>Đơn</TableHead>
            {showPayments ? <TableHead>Thanh toán</TableHead> : null}
            {onAction ? <TableHead>Thao tác</TableHead> : null}
          </TableRow>
        </TableHeader>
        <TableBody>
          {orders.map((order) => (
            <TableRow key={order.id} className={cn(order.status === 'HUY' && 'text-muted-foreground')}>
              <TableCell>
                <Link to={orderDetailPath(order.id)} className="whitespace-nowrap font-mono text-xs font-semibold text-primary underline-offset-4 hover:underline focus-visible:rounded-sm">
                  {order.code}
                </Link>
              </TableCell>
              <TableCell className="whitespace-nowrap text-muted-foreground">{formatDateTime(order.createdAt)}</TableCell>
              <TableCell className="min-w-48">
                <div className="flex items-center gap-2">
                  <span className="whitespace-nowrap font-medium text-foreground">{order.customer.name}</span>
                  <StatusBadge status={order.customer.group} />
                </div>
                <span className="text-xs text-muted-foreground">{order.customer.phone}</span>
              </TableCell>
              <TableCell className="min-w-56 max-w-72">
                <p className="line-clamp-2 text-sm">{order.itemsSummary}</p>
                {order.shellStatus ? (
                  <div className="mt-1 flex gap-1">
                    <ShellStatusBadge status={order.shellStatus} />
                    {order.shellOutstanding ? <span className="text-xs text-muted-foreground">còn nợ {order.shellOutstanding} vỏ</span> : null}
                  </div>
                ) : null}
              </TableCell>
              <TableCell className="whitespace-nowrap text-right font-semibold tabular-nums">{formatVnd(order.totalAmount)}</TableCell>
              {showPayments ? <TableCell className="whitespace-nowrap text-right tabular-nums">{formatVnd(order.paidAmount)}</TableCell> : null}
              {showPayments ? (
                <TableCell className={cn('whitespace-nowrap text-right tabular-nums', order.debtAmount > 0 && 'font-semibold text-status-credit')}>
                  {formatVnd(order.debtAmount)}
                </TableCell>
              ) : null}
              <TableCell className="whitespace-nowrap">
                {order.seller.fullName}
                {order.seller.employmentEnded ? <span className="ml-1 text-xs text-muted-foreground">(đã nghỉ)</span> : null}
              </TableCell>
              <TableCell className="whitespace-nowrap">
                {order.shipper ? order.shipper.fullName : order.fulfillment === 'GIAO_TAN_NOI' ? <span className="text-destructive">Chưa gán người giao</span> : <span className="text-muted-foreground">Tại cửa hàng</span>}
              </TableCell>
              <TableCell>
                <StatusBadge status={order.status} />
                {pendingLabelOf(order) ? <p className="mt-1 whitespace-nowrap text-xs text-muted-foreground">{pendingLabelOf(order)}</p> : null}
                {order.storePayoutAmount > 0 ? <p className="mt-0.5 whitespace-nowrap text-xs font-medium text-status-credit">Trả khách {formatVnd(order.storePayoutAmount)}{order.storePayoutConfirmedAt ? ' (đã trả)' : ''}</p> : null}
              </TableCell>
              {showPayments ? (
                <TableCell>{order.paymentStatus ? <StatusBadge status={order.paymentStatus} /> : <span className="text-muted-foreground">—</span>}</TableCell>
              ) : null}
              {onAction ? <TableCell className="min-w-56"><OrderRowActions order={order} onAction={onAction} /></TableCell> : null}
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
          <div className="hidden h-4 w-24 animate-pulse rounded bg-muted sm:block" />
          <div className="hidden h-4 w-20 animate-pulse rounded bg-muted md:block" />
        </div>
      ))}
    </div>
  )
}