import { ChevronLeft, ChevronRight, History, RefreshCw, TriangleAlert, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { CLIENT_ERROR_CODES } from '../../../shared/api/ApiError'
import { env } from '../../../shared/config/env'
import { ROUTE_PATHS } from '../../../shared/config/paths'
import { useLoadState } from '../../../shared/hooks/useLoadState'
import { FilterChip } from '../../../shared/components/FilterChip'
import { Badge, Button, Card, CardContent, cn, Input, Label, Select, SelectContent, SelectItem, SelectTrigger, SelectValue, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../../shared/ui'
import { formatDateString, isDateString, vietnamToday } from '../../../shared/utils/date'
import { formatDateTime, formatQuantity } from '../../../shared/utils/format'
import { useAuth } from '../../auth/useAuth'
import { InventoryTabs } from '../components/InventoryTabs'
import { MovementTypeBadge } from '../components/StockBadges'
import { canWriteInventory } from '../permissions'
import { inventoryService } from '../services/inventoryService'
import { MOVEMENT_LABELS, MOVEMENT_TYPES, type MovementPage, type MovementType, type StockMovement } from '../types'
import { formatSignedQuantity, movementChanges } from '../utils/inventory'

const PAGE_SIZE = 20
const ALL = 'ALL'

function Changes({ movement }: { movement: StockMovement }) {
  return (
    <div className="space-y-0.5">
      {movementChanges(movement).map((change) => (
        <p key={change.bucket} className="tabular-nums">
          <span className={cn('font-semibold', change.delta > 0 ? 'text-success' : 'text-destructive')}>{formatSignedQuantity(change.delta)}</span>{' '}
          <span className="text-muted-foreground">{change.label}</span>
        </p>
      ))}
    </div>
  )
}

function Balances({ movement }: { movement: StockMovement }) {
  const changes = movementChanges(movement).filter((change) => change.after !== undefined)
  if (changes.length === 0) return <span className="text-muted-foreground">—</span>
  return (
    <div className="space-y-0.5">
      {changes.map((change) => (
        <p key={change.bucket} className="tabular-nums">
          {change.before !== undefined ? <>{formatQuantity(change.before)} → </> : null}<span className="font-semibold">{formatQuantity(change.after ?? 0)}</span>
        </p>
      ))}
    </div>
  )
}

function Reference({ movement }: { movement: StockMovement }) {
  if (movement.orderCode) {
    return <Link to={`${ROUTE_PATHS.orders}?q=${encodeURIComponent(movement.orderCode)}`} className="font-mono text-xs font-semibold text-primary hover:underline" title="Mở danh sách đơn">{movement.orderCode}</Link>
  }
  if (movement.reference || movement.documentDate) {
    return (
      <span className="text-xs">
        {movement.reference ? <span className="font-mono font-semibold">{movement.reference}</span> : null}
        {movement.documentDate ? <span className="block text-muted-foreground">Ngày nhập {formatDateString(movement.documentDate)}</span> : null}
      </span>
    )
  }
  return <span className="text-muted-foreground">—</span>
}

/** Lịch sử phát sinh kho (BR-03): chỉ đọc, mới nhất trước. Điều chỉnh luôn có lý do ở cột ghi chú. */
export function StockHistoryPage() {
  const { user } = useAuth()
  const canWrite = canWriteInventory(user)
  const [searchParams, setSearchParams] = useSearchParams()
  const today = vietnamToday()

  const productId = searchParams.get('product') ?? ''
  const typeParam = searchParams.get('type')
  const type = MOVEMENT_TYPES.find((item) => item === typeParam) ?? null
  const from = isDateString(searchParams.get('from')) ? (searchParams.get('from') ?? '') : ''
  const to = isDateString(searchParams.get('to')) ? (searchParams.get('to') ?? '') : ''
  const rangeInvalid = from !== '' && to !== '' && from > to
  const [page, setPage] = useState(1)

  const setParam = (key: string, value: string | null) => {
    const next = new URLSearchParams(searchParams)
    if (value) next.set(key, value)
    else next.delete(key)
    setSearchParams(next)
    setPage(1)
  }

  const overview = useLoadState((signal) => inventoryService.getOverview(signal))
  const products = useMemo(() => (overview.state.status === 'success' ? overview.state.data.items : []), [overview.state])

  const queryKey = JSON.stringify({ productId, type, from, to, page, rangeInvalid })
  const { state, reload } = useLoadState<MovementPage>(
    async (signal) =>
      rangeInvalid
        ? { items: [], total: 0, page: 1, pageSize: PAGE_SIZE }
        : inventoryService.listMovements({ productId: productId || undefined, type: type ?? undefined, fromDate: from || undefined, toDate: to || undefined, page, pageSize: PAGE_SIZE }, signal),
    { key: queryKey, errorMessage: 'Không tải được lịch sử phát sinh. Vui lòng thử lại.' },
  )

  const filterActive = productId !== '' || type !== null || from !== '' || to !== ''
  const data = state.status === 'success' ? state.data : null
  const pageCount = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1
  const shown = data ? data.items : []

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Lịch sử phát sinh kho</h1>
          <p className="mt-1 text-sm text-muted-foreground">Mọi thay đổi tồn là một dòng phát sinh: không sửa, không xóa.</p>
        </div>
        {env.useMock ? <Badge variant="warning">Dữ liệu demo</Badge> : null}
      </header>
      <InventoryTabs canWrite={canWrite} />

      <div className="space-y-3">
        <div className="flex flex-wrap items-end gap-3">
          <div className="w-full space-y-1.5 sm:w-64">
            <Label htmlFor="history-product">Sản phẩm</Label>
            <Select value={productId || ALL} onValueChange={(value) => setParam('product', value === ALL ? null : value)}>
              <SelectTrigger id="history-product"><SelectValue placeholder="Tất cả sản phẩm" /></SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>Tất cả sản phẩm</SelectItem>
                {products.map((item) => <SelectItem key={item.productId} value={item.productId}>{item.name} · {item.brand}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="history-from">Từ ngày</Label>
            <Input id="history-from" type="date" max={today} value={from} onChange={(event) => setParam('from', event.target.value)} className="w-44" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="history-to">Đến ngày</Label>
            <Input id="history-to" type="date" max={today} value={to} onChange={(event) => setParam('to', event.target.value)} className="w-44" />
          </div>
          {filterActive ? <Button type="button" variant="ghost" size="sm" onClick={() => { setSearchParams({}); setPage(1) }}><X className="h-4 w-4" aria-hidden="true" /> Xóa bộ lọc</Button> : null}
        </div>
        {rangeInvalid ? <p role="alert" className="text-sm font-medium text-destructive">Ngày bắt đầu phải trước hoặc bằng ngày kết thúc.</p> : null}
        <div role="group" aria-label="Loại phát sinh" className="flex flex-wrap gap-1.5">
          <FilterChip pressed={type === null} onClick={() => setParam('type', null)}>Tất cả loại</FilterChip>
          {MOVEMENT_TYPES.map((item: MovementType) => (
            <FilterChip key={item} pressed={type === item} onClick={() => setParam('type', type === item ? null : item)}>{MOVEMENT_LABELS[item]}</FilterChip>
          ))}
        </div>
      </div>

      {state.status === 'error' ? (
        <Card role="alert">
          <CardContent className="flex flex-col items-center gap-3 p-8 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-destructive/10 text-destructive"><TriangleAlert className="h-6 w-6" aria-hidden="true" /></span>
            <h2 className="text-base font-semibold">Không tải được lịch sử</h2>
            <p className="max-w-lg text-sm text-muted-foreground">{state.message}</p>
            {state.code === CLIENT_ERROR_CODES.notImplemented ? <p className="max-w-lg text-xs text-muted-foreground">Backend chưa có API kho. Đặt VITE_USE_MOCK=true trong .env.local để xem dữ liệu demo.</p> : null}
            <Button type="button" variant="outline" onClick={reload}><RefreshCw className="h-4 w-4" aria-hidden="true" /> Thử lại</Button>
          </CardContent>
        </Card>
      ) : state.status === 'loading' ? (
        <div className="space-y-2 rounded-lg border bg-card p-4" role="status" aria-busy="true" aria-label="Đang tải lịch sử">{Array.from({ length: 8 }, (_, i) => <div key={i} className="h-10 animate-pulse rounded-md bg-muted" />)}</div>
      ) : shown.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 p-10 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-secondary text-muted-foreground"><History className="h-6 w-6" aria-hidden="true" /></span>
            <h2 className="text-base font-semibold">{filterActive ? 'Không có phát sinh khớp bộ lọc' : 'Chưa có phát sinh nào'}</h2>
            <p className="max-w-md text-sm text-muted-foreground">{filterActive ? 'Thử mở rộng khoảng ngày hoặc bỏ bớt bộ lọc.' : 'Lịch sử sẽ xuất hiện khi có nhập kho, bán hàng, thu hồi vỏ hoặc điều chỉnh.'}</p>
            {filterActive ? <Button type="button" onClick={() => { setSearchParams({}); setPage(1) }}>Xóa bộ lọc</Button> : null}
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="hidden overflow-hidden rounded-lg border bg-card md:block">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Thời điểm</TableHead><TableHead>Loại</TableHead><TableHead>Sản phẩm</TableHead>
                  <TableHead>Thay đổi</TableHead><TableHead title="Tồn trước → tồn sau của nhóm bị đổi">Tồn trước → sau</TableHead>
                  <TableHead>Người thực hiện</TableHead><TableHead>Đơn / chứng từ</TableHead><TableHead>Ghi chú / lý do</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {shown.map((movement) => (
                  <TableRow key={movement.id} className="align-top">
                    <TableCell className="whitespace-nowrap tabular-nums">{formatDateTime(movement.occurredAt)}</TableCell>
                    <TableCell><MovementTypeBadge type={movement.type} /></TableCell>
                    <TableCell className="font-medium">{movement.productName}</TableCell>
                    <TableCell><Changes movement={movement} /></TableCell>
                    <TableCell><Balances movement={movement} /></TableCell>
                    <TableCell className="whitespace-nowrap">{movement.actorName}</TableCell>
                    <TableCell><Reference movement={movement} /></TableCell>
                    <TableCell className="max-w-[18rem] text-muted-foreground">{movement.note ?? '—'}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <ul className="space-y-3 md:hidden" aria-label="Lịch sử phát sinh">
            {shown.map((movement) => (
              <li key={movement.id}>
                <Card className="space-y-2 p-4 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2"><MovementTypeBadge type={movement.type} /><span className="text-xs tabular-nums text-muted-foreground">{formatDateTime(movement.occurredAt)}</span></div>
                  <p className="font-semibold">{movement.productName}</p>
                  <div className="flex flex-wrap items-start justify-between gap-3"><Changes movement={movement} /><Balances movement={movement} /></div>
                  <p className="text-xs text-muted-foreground">{movement.actorName}</p>
                  <Reference movement={movement} />
                  {movement.note ? <p className="text-xs text-muted-foreground">{movement.note}</p> : null}
                </Card>
              </li>
            ))}
          </ul>
          <nav className="flex flex-wrap items-center justify-between gap-3" aria-label="Phân trang">
            <p className="text-sm text-muted-foreground">{formatQuantity(data?.total ?? 0)} phát sinh</p>
            <div className="flex items-center gap-2">
              <Button type="button" variant="outline" size="sm" disabled={(data?.page ?? 1) <= 1} onClick={() => setPage((current) => Math.max(1, current - 1))}><ChevronLeft className="h-4 w-4" aria-hidden="true" /> Trước</Button>
              <span className="min-w-20 text-center text-sm tabular-nums">Trang {data?.page ?? 1}/{pageCount}</span>
              <Button type="button" variant="outline" size="sm" disabled={(data?.page ?? 1) >= pageCount} onClick={() => setPage((current) => current + 1)}>Sau <ChevronRight className="h-4 w-4" aria-hidden="true" /></Button>
            </div>
          </nav>
        </>
      )}
    </div>
  )
}
