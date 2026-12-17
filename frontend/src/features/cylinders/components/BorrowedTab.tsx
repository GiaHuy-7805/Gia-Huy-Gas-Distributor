import { ChevronDown, ChevronRight, PackageCheck, Search } from 'lucide-react'
import { Fragment, useState } from 'react'
import { Link } from 'react-router-dom'
import { EmptyState, ErrorState, LoadingRows } from '../../../shared/components/QueryStates'
import { Pagination } from '../../../shared/components/Pagination'
import { useAsyncData } from '../../../shared/hooks/useAsyncData'
import { orderDetailPath } from '../../../shared/config/paths'
import { formatDate, formatQuantity } from '../../../shared/utils/format'
import { Button, Card, Input, Label, Select, SelectContent, SelectItem, SelectTrigger, SelectValue, StatusBadge, Table, TableBody, TableCell, TableHead, TableHeader, TableRow, cn } from '../../../shared/ui'
import type { ViewerIdentity } from '../../auth/types'
import { cylinderService } from '../services/cylinderService'
import { CYLINDER_TYPE_LABELS, type CustomerGroup } from '../types'
import { useDebouncedValue } from './useDebouncedSearch'

const ALL = '__all__'
const DAY_MS = 24 * 60 * 60 * 1000

interface BorrowedTabProps {
  viewer: ViewerIdentity
  ownScope: boolean
}

/** UC-10, UC-14: vỏ khách đang mượn (V2). Đây là nợ vỏ, không phải công nợ tiền. */
export function BorrowedTab({ viewer, ownScope }: BorrowedTabProps) {
  const [search, setSearch] = useState('')
  const [group, setGroup] = useState<CustomerGroup | ''>('')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(new Set())
  const q = useDebouncedValue(search.trim())

  const { state, reload } = useAsyncData(
    () => cylinderService.listDebtCustomers({ q, group, page, pageSize }, viewer),
    JSON.stringify([q, group, page, pageSize, viewer.id, viewer.roles]),
    { errorMessage: 'Không tải được danh sách vỏ đang mượn.' },
  )
  const result = state.phase === 'ready' ? state.data : null
  const filtered = q !== '' || group !== ''

  const toggle = (customerId: string) =>
    setExpanded((previous) => {
      const next = new Set(previous)
      if (!next.delete(customerId)) next.add(customerId)
      return next
    })

  return (
    <Card className="overflow-hidden">
      <div className="space-y-3 p-4">
        <p className="text-sm text-muted-foreground">
          {ownScope ? 'Chỉ gồm vỏ thuộc các đơn được giao cho bạn.' : 'Khách đang giữ vỏ chưa trả (mượn vỏ). Thu hồi bằng nút "Vỏ" trên từng đơn ở Danh sách đơn. Số vỏ nợ tách biệt với công nợ tiền.'}
        </p>
        <div className="grid gap-3 sm:grid-cols-[1fr_14rem]">
          <div className="space-y-1.5">
            <Label htmlFor="borrowed-search">Tìm kiếm</Label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
              <Input id="borrowed-search" type="search" className="pl-9" placeholder="Tên khách, số điện thoại hoặc mã đơn" value={search} onChange={(event) => { setSearch(event.target.value); setPage(1) }} autoComplete="off" />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="borrowed-group">Nhóm khách</Label>
            <Select value={group || ALL} onValueChange={(value) => { setGroup(value === ALL ? '' : (value as CustomerGroup)); setPage(1) }}>
              <SelectTrigger id="borrowed-group"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>Tất cả nhóm</SelectItem>
                <SelectItem value="LE">Khách lẻ</SelectItem>
                <SelectItem value="QUAN">Khách quán</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>

      <div className="border-t">
        {state.phase === 'loading' ? <LoadingRows label="Đang tải vỏ đang mượn" /> : null}
        {state.phase === 'error' ? <ErrorState title="Không tải được vỏ đang mượn" message={state.message} onRetry={reload} /> : null}
        {result && result.total === 0 ? (
          <EmptyState
            icon={PackageCheck}
            title={filtered ? 'Không có khách nào khớp bộ lọc' : ownScope ? 'Không có vỏ nào cần thu trong các đơn của bạn' : 'Không có khách nào đang mượn vỏ'}
            description={filtered ? 'Thử đổi từ khóa hoặc nhóm khách.' : 'Khi quản lý chọn "Mượn vỏ" trên đơn, khoản nợ vỏ sẽ xuất hiện ở đây.'}
            action={filtered ? <Button variant="outline" onClick={() => { setSearch(''); setGroup(''); setPage(1) }}>Xóa bộ lọc</Button> : undefined}
          />
        ) : null}
        {result && result.total > 0 ? (
          <>
            <div className={cn('transition-opacity', state.phase === 'ready' && state.refreshing && 'opacity-60')}>
              <Table className="min-w-[860px]">
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="w-10"><span className="sr-only">Mở chi tiết</span></TableHead>
                    <TableHead>Khách hàng</TableHead>
                    <TableHead className="text-right">Vỏ còn nợ</TableHead>
                    <TableHead>Nợ từ ngày</TableHead>
                    <TableHead>Đơn liên quan</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {result.items.map((summary) => {
                    const open = expanded.has(summary.customer.id)
                    const age = Math.max(0, Math.floor((Date.now() - new Date(summary.oldestBorrowedAt).getTime()) / DAY_MS))
                    return (
                      <Fragment key={summary.customer.id}>
                        <TableRow>
                          <TableCell>
                            <button type="button" onClick={() => toggle(summary.customer.id)} aria-expanded={open} aria-label={`${open ? 'Thu gọn' : 'Xem'} các khoản nợ vỏ của ${summary.customer.name}`} className="rounded-sm p-1 text-muted-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                              {open ? <ChevronDown className="h-4 w-4" aria-hidden="true" /> : <ChevronRight className="h-4 w-4" aria-hidden="true" />}
                            </button>
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-2"><span className="whitespace-nowrap font-medium">{summary.customer.name}</span><StatusBadge status={summary.customer.group} /></div>
                            <span className="text-xs text-muted-foreground">{summary.customer.phone}</span>
                          </TableCell>
                          <TableCell className="whitespace-nowrap text-right text-base font-semibold tabular-nums">{formatQuantity(summary.outstandingQuantity)} vỏ</TableCell>
                          <TableCell className="whitespace-nowrap">{formatDate(summary.oldestBorrowedAt)}<span className="block text-xs text-muted-foreground">{age} ngày trước</span></TableCell>
                          <TableCell>
                            <div className="flex flex-wrap gap-x-3 gap-y-1">
                              {summary.orders.map((order) => <Link key={order.id} to={orderDetailPath(order.id)} className="whitespace-nowrap font-mono text-xs font-semibold text-primary underline-offset-4 hover:underline">{order.code}</Link>)}
                            </div>
                          </TableCell>
                        </TableRow>
                        {open ? (
                          <TableRow className="bg-muted/40 hover:bg-muted/40">
                            <TableCell />
                            <TableCell colSpan={4}>
                              <ul className="divide-y rounded-lg border bg-card">
                                {summary.debts.map((debt) => (
                                  <li key={debt.id} className="flex flex-wrap items-center justify-between gap-3 px-3 py-2.5 text-sm">
                                    <div>
                                      <p className="font-medium">{debt.productName} <span className="font-normal text-muted-foreground">({CYLINDER_TYPE_LABELS[debt.cylinderType]})</span></p>
                                      <p className="text-xs text-muted-foreground">Mượn {formatDate(debt.borrowedAt)} · đơn <Link to={orderDetailPath(debt.order.id)} className="font-mono text-primary hover:underline">{debt.order.code}</Link></p>
                                    </div>
                                    <div className="flex items-center gap-3">
                                      <span className="tabular-nums">Còn nợ <strong>{formatQuantity(debt.outstandingQuantity)}</strong>/{formatQuantity(debt.quantity)} vỏ</span>
                                    </div>
                                  </li>
                                ))}
                              </ul>
                            </TableCell>
                          </TableRow>
                        ) : null}
                      </Fragment>
                    )
                  })}
                </TableBody>
              </Table>
            </div>
            <Pagination page={page} pageSize={pageSize} total={result.total} unit="khách" onPageChange={setPage} onPageSizeChange={(size) => { setPageSize(size); setPage(1) }} />
          </>
        ) : null}
      </div>
    </Card>
  )
}