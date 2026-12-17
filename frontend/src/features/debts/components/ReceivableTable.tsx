import { Wallet } from 'lucide-react'
import { Badge, Button, StatusBadge, Table, TableBody, TableCell, TableHead, TableHeader, TableRow, cn } from '../../../shared/ui'
import { formatDate, formatVnd } from '../../../shared/utils/format'
import type { ReceivableSummary } from '../types'

interface ReceivableTableProps {
  items: readonly ReceivableSummary[]
  selectedId: string | null
  canCollect: boolean
  loading: boolean
  onSelect: (receivable: ReceivableSummary) => void
  onCollect: (receivable: ReceivableSummary) => void
}

/** Mỗi dòng là một kỳ thu nợ (khách LE) hoặc một đơn (khách QUAN). */
export function ReceivableTable({ items, selectedId, canCollect, loading, onSelect, onCollect }: ReceivableTableProps) {
  return (
    <Table className={loading ? 'opacity-60 transition-opacity' : undefined}>
      <TableHeader>
        <TableRow>
          <TableHead>Khách / khoản nợ</TableHead>
          <TableHead>Hạn</TableHead>
          <TableHead className="text-right">Phải thu</TableHead>
          <TableHead className="text-right">Đã thu</TableHead>
          <TableHead className="text-right">Còn lại</TableHead>
          <TableHead>Trạng thái</TableHead>
          {canCollect ? <TableHead><span className="sr-only">Thao tác</span></TableHead> : null}
        </TableRow>
      </TableHeader>
      <TableBody>
        {items.map((item) => {
          const selected = item.id === selectedId
          return (
            <TableRow key={item.id} data-state={selected ? 'selected' : undefined} className={cn('cursor-pointer', selected ? 'bg-primary/5' : undefined)} onClick={() => onSelect(item)}>
              <TableCell className="min-w-56">
                <button
                  type="button"
                  aria-pressed={selected}
                  onClick={(event) => {
                    event.stopPropagation()
                    onSelect(item)
                  }}
                  className="text-left font-semibold text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {item.customerName}
                </button>
                <p className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                  <StatusBadge status={item.group} />
                  <span>{item.label}</span>
                  {item.kind === 'PERIOD' ? <Badge variant="secondary">{item.orderCount} đơn gộp</Badge> : null}
                  {item.isDemo ? <Badge variant="warning">Demo</Badge> : null}
                </p>
              </TableCell>
              <TableCell className="whitespace-nowrap">{formatDate(item.dueDate)}</TableCell>
              <TableCell className="whitespace-nowrap text-right tabular-nums">{formatVnd(item.totalAmount)}</TableCell>
              <TableCell className="whitespace-nowrap text-right tabular-nums">{formatVnd(item.paidAmount)}</TableCell>
              <TableCell className="whitespace-nowrap text-right font-semibold tabular-nums">{formatVnd(item.remaining)}</TableCell>
              <TableCell><StatusBadge status={item.status} /></TableCell>
              {canCollect ? (
                <TableCell className="text-right">
                  {item.remaining > 0 ? (
                    <Button
                      size="sm"
                      onClick={(event) => {
                        event.stopPropagation()
                        onCollect(item)
                      }}
                    >
                      <Wallet className="h-4 w-4" aria-hidden="true" /> Thu tiền
                    </Button>
                  ) : null}
                </TableCell>
              ) : null}
            </TableRow>
          )
        })}
      </TableBody>
    </Table>
  )
}
