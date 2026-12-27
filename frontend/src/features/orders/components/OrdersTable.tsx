import { ArrowDown, ArrowUp, ChevronsUpDown, Store, Truck } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { orderDetailPath } from '../../../shared/config/paths'
import { formatVnd } from '../../../shared/utils/format'
import { cn, StatusBadge, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../../shared/ui'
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
  className?: string
}

function SortableHead({ field, label, query, onSort, align, className }: ColumnProps) {
  const active = query.sortBy === field
  const Icon = !active ? ChevronsUpDown : query.sortDir === 'asc' ? ArrowUp : ArrowDown
  return (
    <TableHead
      aria-sort={!active ? 'none' : query.sortDir === 'asc' ? 'ascending' : 'descending'}
      className={cn(align === 'right' && 'text-right', className)}
    >
      <button
        type="button"
        onClick={() => onSort(field)}
        className={cn(
          'inline-flex items-center gap-1 rounded-sm uppercase tracking-wider hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
          active && 'text-primary',
        )}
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
    const item = (label: string, action: OrderRowAction, destructive?: boolean): RowMenuItem => ({
      label,
      destructive,
      onSelect: () => onAction(action, order),
    })
    if (order.status === 'NHAP') {
      return [
        item('Xác nhận đơn', 'confirm'),
        item('In hóa đơn tạm tính', 'print'),
        item('Xem chi tiết', 'view'),
        item('Sửa đơn nháp', 'edit'),
        item('Xóa', 'delete', true),
      ]
    }
    if (order.status === 'HOAN_THANH') {
      return [item('Xem chi tiết', 'view'), item('In hóa đơn', 'print')]
    }
    return [item('Xem chi tiết', 'view')]
  }

  return (
    <div className={cn('transition-opacity duration-normal', refreshing && 'opacity-60')} aria-busy={refreshing}>
      <Table>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead className="hidden w-12 text-center md:table-cell">STT</TableHead>
            <SortableHead field="code" label="Mã đơn" {...sortProps} className="w-[120px] sm:w-[132px]" />
            <SortableHead field="customer" label="Khách hàng" {...sortProps} className="sm:w-[190px]" />
            <TableHead className="hidden lg:table-cell">Hàng hóa & Vỏ</TableHead>
            <SortableHead field="totalAmount" label={showPayments ? 'Số tiền' : 'Tổng tiền'} align="right" {...sortProps} className="sm:w-[165px]" />
            <TableHead className="hidden sm:table-cell sm:w-[185px]">Trạng thái & Giao nhận</TableHead>
            <TableHead className="w-10 text-right"><span className="sr-only">Menu</span></TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {orders.map((order, index) => {
            const pending = pendingLabelOf(order)
            const stt = (query.page - 1) * query.pageSize + index + 1
            return (
              <TableRow
                key={order.id}
                className={cn(
                  'group cursor-pointer',
                  order.status === 'HUY' && 'text-muted-foreground opacity-80',
                )}
                onClick={(event) => {
                  const target = event.target as HTMLElement
                  if (event.currentTarget.contains(target) && !target.closest('a,button')) {
                    navigate(orderDetailPath(order.id))
                  }
                }}
              >
                <TableCell className="hidden text-center align-top text-xs tabular-nums text-muted-foreground md:table-cell">{stt}</TableCell>
                <TableCell className="align-top">
                  <Link
                    to={orderDetailPath(order.id)}
                    className="whitespace-nowrap font-mono text-xs font-bold text-primary underline-offset-4 group-hover:underline focus-visible:rounded-sm"
                  >
                    {order.code}
                  </Link>
                  <div className="mt-1 sm:hidden">
                    <StatusBadge status={order.status} />
                  </div>
                  {order.supplementOf ? (
                    <p className="mt-0.5 whitespace-nowrap text-[11px] font-medium text-warning">
                      Bổ sung cho #{order.supplementOf.invoiceNumber}
                    </p>
                  ) : null}
                </TableCell>

                <TableCell className="max-w-[145px] align-top sm:max-w-[200px]">
                  <p className="truncate text-xs font-semibold text-foreground sm:text-sm" title={order.customer.name}>
                    {order.customer.name}
                  </p>
                  <span className="text-[11px] tabular-nums text-muted-foreground sm:text-xs">{order.customer.phone}</span>
                  <p className="mt-0.5 line-clamp-1 text-[11px] text-muted-foreground lg:hidden" title={order.itemsSummary}>
                    {order.itemsSummary}
                  </p>
                </TableCell>

                <TableCell className="hidden min-w-[200px] max-w-[320px] align-top lg:table-cell">
                  <p className="line-clamp-2 text-sm text-foreground/90" title={order.itemsSummary}>
                    {order.itemsSummary}
                  </p>
                  {order.shellStatus ? (
                    <div className="mt-1 flex flex-wrap items-center gap-1.5">
                      <ShellStatusBadge status={order.shellStatus} />
                      {order.shellOutstanding ? (
                        <span className="whitespace-nowrap text-[11px] font-semibold text-status-credit">
                          Nợ {order.shellOutstanding} vỏ
                        </span>
                      ) : null}
                    </div>
                  ) : null}
                </TableCell>

                <TableCell className="whitespace-nowrap text-right align-top tabular-nums">
                  <p className="font-bold text-foreground">{formatVnd(order.totalAmount)}</p>
                  {showPayments ? (
                    order.debtAmount > 0 ? (
                      <p className="mt-0.5 text-xs">
                        {order.paidAmount > 0 ? <span className="text-muted-foreground">Thu {formatVnd(order.paidAmount)} · </span> : null}
                        <span className="font-semibold text-status-credit">Nợ {formatVnd(order.debtAmount)}</span>
                      </p>
                    ) : order.storePayoutAmount > 0 ? (
                      <p className="mt-0.5 text-xs font-medium text-warning">
                        Trả khách {formatVnd(order.storePayoutAmount)}
                      </p>
                    ) : order.status === 'HOAN_THANH' ? (
                      <p className="mt-0.5 text-xs text-success">Đã thu đủ</p>
                    ) : (
                      <p className="mt-0.5 text-xs text-muted-foreground">Chưa thu</p>
                    )
                  ) : null}
                </TableCell>

                <TableCell className="hidden align-top sm:table-cell">
                  <div className="flex flex-col items-start gap-1">
                    <StatusBadge status={order.status} />
                    <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                      {order.shipper ? (
                        <>
                          <Truck className="h-3 w-3 shrink-0 text-primary/70" aria-hidden="true" />
                          <span className="truncate max-w-[140px]" title={order.shipper.fullName}>{order.shipper.fullName}</span>
                        </>
                      ) : order.fulfillment === 'GIAO_TAN_NOI' ? (
                        <span className="font-medium text-destructive">Chưa gán người giao</span>
                      ) : (
                        <>
                          <Store className="h-3 w-3 shrink-0 text-muted-foreground" aria-hidden="true" />
                          <span>Tại cửa hàng</span>
                        </>
                      )}
                    </span>
                    {pending ? <p className="text-[11px] text-muted-foreground/85">{pending}</p> : null}
                  </div>
                </TableCell>

                <TableCell className="text-right align-top">
                  <RowMenu items={menuOf(order)} />
                </TableCell>
              </TableRow>
            )
          })}
        </TableBody>
      </Table>
    </div>
  )
}

export function OrdersTableSkeleton({ rows = 8 }: { rows?: number }) {
  return (
    <div role="status" aria-label="Đang tải danh sách đơn hàng" className="divide-y">
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className="flex items-center gap-4 px-4 py-3.5">
          <div className="h-4 w-24 animate-pulse rounded bg-muted" />
          <div className="h-4 w-32 animate-pulse rounded bg-muted" />
          <div className="h-4 flex-1 animate-pulse rounded bg-muted" />
          <div className="h-4 w-24 animate-pulse rounded bg-muted" />
        </div>
      ))}
    </div>
  )
}
