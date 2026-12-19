import { Landmark, Search } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { EmptyState, ErrorState, LoadingRows } from '../../../shared/components/QueryStates'
import { Pagination } from '../../../shared/components/Pagination'
import { orderDetailPath } from '../../../shared/config/paths'
import { useAsyncData } from '../../../shared/hooks/useAsyncData'
import { formatDate, formatQuantity, formatVnd } from '../../../shared/utils/format'
import { Badge, Button, Card, Input, Label, Select, SelectContent, SelectItem, SelectTrigger, SelectValue, StatusBadge, Table, TableBody, TableCell, TableHead, TableHeader, TableRow, cn } from '../../../shared/ui'
import type { ViewerIdentity } from '../../auth/types'
import { cylinderService } from '../services/cylinderService'
import { CYLINDER_TYPE_LABELS, type CylinderType, type DepositStatus } from '../types'
import { useDebouncedValue } from './useDebouncedSearch'

const ALL = '__all__'

interface DepositsTabProps {
  viewer: ViewerIdentity
  canRefund: boolean
  onStartRefund: (depositId: string) => void
}

/** Cọc vỏ CŨ (dữ liệu lịch sử): khoản phải hoàn cho khách, không tính vào doanh thu. Đơn mới không tạo cọc. */
export function DepositsTab({ viewer, canRefund, onStartRefund }: DepositsTabProps) {
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState<DepositStatus | ''>('DANG_GIU')
  const [cylinderType, setCylinderType] = useState<CylinderType | ''>('')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)
  const q = useDebouncedValue(search.trim())

  const { state, reload } = useAsyncData(
    () => cylinderService.listDeposits({ q, status, cylinderType, page, pageSize }, viewer),
    JSON.stringify([q, status, cylinderType, page, pageSize, viewer.id, viewer.roles]),
    { errorMessage: 'Không tải được danh sách cọc vỏ.' },
  )
  const result = state.phase === 'ready' ? state.data : null

  return (
    <div className="space-y-4">
      {result ? (
        <Card className="flex flex-wrap items-center justify-between gap-3 p-4">
          <div>
            <p className="text-sm text-muted-foreground">Đang giữ của khách</p>
            <p className="text-2xl font-bold tabular-nums">{formatVnd(result.holdingAmount)} <span className="text-base font-medium text-muted-foreground">· {formatQuantity(result.holdingCount)} khoản</span></p>
          </div>
          <p className="max-w-md text-sm text-muted-foreground">Tiền cọc là khoản phải hoàn cho khách, không tính vào doanh thu.</p>
        </Card>
      ) : null}

      <Card className="overflow-hidden">
        <div className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-[1fr_12rem_12rem]">
          <div className="space-y-1.5">
            <Label htmlFor="deposit-search">Tìm kiếm</Label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
              <Input id="deposit-search" type="search" className="pl-9" placeholder="Tên khách, số điện thoại hoặc mã đơn" value={search} onChange={(event) => { setSearch(event.target.value); setPage(1) }} autoComplete="off" />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="deposit-status">Trạng thái cọc</Label>
            <Select value={status || ALL} onValueChange={(value) => { setStatus(value === ALL ? '' : (value as DepositStatus)); setPage(1) }}>
              <SelectTrigger id="deposit-status"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="DANG_GIU">Đang giữ</SelectItem>
                <SelectItem value="DA_HOAN">Đã hoàn</SelectItem>
                <SelectItem value={ALL}>Tất cả</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="deposit-type">Loại bình</Label>
            <Select value={cylinderType || ALL} onValueChange={(value) => { setCylinderType(value === ALL ? '' : (value as CylinderType)); setPage(1) }}>
              <SelectTrigger id="deposit-type"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>Tất cả loại</SelectItem>
                <SelectItem value="LON">{CYLINDER_TYPE_LABELS.LON}</SelectItem>
                <SelectItem value="NHO">{CYLINDER_TYPE_LABELS.NHO}</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="border-t">
          {state.phase === 'loading' ? <LoadingRows label="Đang tải cọc vỏ" /> : null}
          {state.phase === 'error' ? <ErrorState title="Không tải được cọc vỏ" message={state.message} onRetry={reload} /> : null}
          {result && result.total === 0 ? <EmptyState icon={Landmark} title="Không có khoản cọc nào" description="Chỉ còn dữ liệu cọc vỏ cũ; đơn mới không tạo cọc. Thử đổi bộ lọc nếu bạn đang tìm khoản đã hoàn." /> : null}
          {result && result.total > 0 ? (
            <>
              <div className={cn('transition-opacity', state.phase === 'ready' && state.refreshing && 'opacity-60')}>
                <Table className="min-w-[960px]">
                  <TableHeader>
                    <TableRow className="hover:bg-transparent">
                      <TableHead>Khách hàng</TableHead><TableHead>Loại bình</TableHead><TableHead className="text-right">Số vỏ</TableHead>
                      <TableHead className="text-right">Tiền cọc</TableHead><TableHead>Ngày nhận cọc</TableHead><TableHead>Đơn</TableHead><TableHead>Trạng thái</TableHead>
                      {canRefund ? <TableHead className="text-right">Thao tác</TableHead> : null}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {result.items.map((deposit) => (
                      <TableRow key={deposit.id}>
                        <TableCell>
                          <div className="flex items-center gap-2"><span className="whitespace-nowrap font-medium">{deposit.customer.name}</span><StatusBadge status={deposit.customer.group} /></div>
                          <span className="text-xs text-muted-foreground">{deposit.customer.phone}</span>
                        </TableCell>
                        <TableCell>{CYLINDER_TYPE_LABELS[deposit.cylinderType]}<span className="block text-xs text-muted-foreground">{deposit.productName}</span></TableCell>
                        <TableCell className="text-right tabular-nums">{formatQuantity(deposit.quantity)}</TableCell>
                        <TableCell className="whitespace-nowrap text-right font-semibold tabular-nums">{formatVnd(deposit.amount)}</TableCell>
                        <TableCell className="whitespace-nowrap">{formatDate(deposit.receivedAt)}</TableCell>
                        <TableCell><Link to={orderDetailPath(deposit.order.id)} className="whitespace-nowrap font-mono text-xs font-semibold text-primary underline-offset-4 hover:underline">{deposit.order.code}</Link></TableCell>
                        <TableCell>
                          {deposit.status === 'DANG_GIU' ? <Badge variant="warning">Đang giữ</Badge> : <Badge variant="success">Đã hoàn</Badge>}
                          {deposit.refund ? <span className="mt-1 block text-xs text-muted-foreground">{formatDate(deposit.refund.refundedAt)} · {formatVnd(deposit.refund.amount)} · {deposit.refund.method}</span> : null}
                        </TableCell>
                        {canRefund ? (
                          <TableCell className="text-right">
                            {deposit.status === 'DANG_GIU' ? <Button size="sm" variant="outline" onClick={() => onStartRefund(deposit.id)}>Hoàn cọc</Button> : <span className="text-muted-foreground">—</span>}
                          </TableCell>
                        ) : null}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              <Pagination page={page} pageSize={pageSize} total={result.total} unit="khoản cọc" onPageChange={setPage} onPageSizeChange={(size) => { setPageSize(size); setPage(1) }} />
            </>
          ) : null}
        </div>
      </Card>
    </div>
  )
}
