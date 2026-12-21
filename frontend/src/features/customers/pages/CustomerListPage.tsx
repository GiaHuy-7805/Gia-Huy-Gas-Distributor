import { Plus, Search, SearchX, Users, X } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { DemoDataNotice } from '../../../shared/components/DemoDataNotice'
import { PageHeader } from '../../../shared/components/PageHeader'
import { Pagination } from '../../../shared/components/Pagination'
import { EmptyState, ErrorState, LoadingBlock } from '../../../shared/components/StateBlocks'
import { ForbiddenPage } from '../../../shared/components/StatusPages'
import { ROUTE_PATHS } from '../../../shared/config/paths'
import { useAsyncResource } from '../../../shared/hooks/useAsyncResource'
import {
  Badge,
  Button,
  Card,
  Checkbox,
  Input,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  StatusBadge,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../../../shared/ui'
import { formatVnd } from '../../../shared/utils/format'
import { useActor } from '../../auth/useActor'
import { getCustomerCapabilities } from '../permissions'
import { formatPhone } from '../rules'
import { customerService } from '../services/customerService'
import { CUSTOMER_GROUPS, type CustomerListQuery } from '../types'

const PAGE_SIZE = 10

function parseQuery(params: URLSearchParams): CustomerListQuery {
  const group = params.get('group')
  const status = params.get('status')
  const page = Number(params.get('page'))
  return {
    q: params.get('q') ?? '',
    group: CUSTOMER_GROUPS.find((item) => item === group) ?? 'ALL',
    status: status === 'HOAT_DONG' || status === 'NGUNG' ? status : 'ALL',
    hasDebt: params.get('debt') === '1',
    overdue: params.get('overdue') === '1',
    borrowingShell: params.get('shell') === '1',
    page: Number.isInteger(page) && page > 0 ? page : 1,
    pageSize: PAGE_SIZE,
  }
}

/** UC-05 · Danh sách khách hàng (WF-07). Bộ lọc nằm trong URL để chia sẻ/quay lại được. */
export function CustomerListPage() {
  const actor = useActor()
  const capabilities = getCustomerCapabilities(actor)
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const query = parseQuery(params)
  const [searchText, setSearchText] = useState(query.q)

  const { q, group, status, hasDebt, overdue, borrowingShell, page, pageSize } = query

  const updateParams = useCallback(
    (changes: Record<string, string | null>) => {
      setParams(
        (current) => {
          const next = new URLSearchParams(current)
          for (const [key, value] of Object.entries(changes)) {
            if (value === null || value === '') next.delete(key)
            else next.set(key, value)
          }
          if (!('page' in changes)) next.delete('page')
          return next
        },
        { replace: true },
      )
    },
    [setParams],
  )

  // Đợi người dùng ngừng gõ rồi mới lọc.
  useEffect(() => {
    if (searchText === q) return
    const timer = setTimeout(() => updateParams({ q: searchText.trim() }), 300)
    return () => clearTimeout(timer)
  }, [searchText, q, updateParams])

  const load = useCallback(
    () => customerService.list({ q, group, status, hasDebt, overdue, borrowingShell, page, pageSize }),
    [q, group, status, hasDebt, overdue, borrowingShell, page, pageSize],
  )
  const { status: loadStatus, data, error, reload } = useAsyncResource(load)

  // Đang ở trang vượt quá số trang hiện có (ví dụ sau khi lọc): quay về trang 1.
  const outOfRange = data !== null && data.total > 0 && data.items.length === 0
  useEffect(() => {
    if (outOfRange) updateParams({ page: null })
  }, [outOfRange, updateParams])

  if (!capabilities.canView) return <ForbiddenPage />

  const hasFilter = q !== '' || group !== 'ALL' || status !== 'ALL' || hasDebt || overdue || borrowingShell
  const clearFilters = () => {
    setSearchText('')
    setParams(new URLSearchParams(), { replace: true })
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title="Khách hàng"
        description="Nhóm LE/QUAN, hạn mức nợ, vỏ đang mượn (tính từ đơn hàng) và cọc vỏ cũ."
        actions={
          capabilities.canCreate ? (
            <Button asChild>
              <Link to={ROUTE_PATHS.customerNew}><Plus className="h-4 w-4" aria-hidden="true" /> Thêm khách hàng</Link>
            </Button>
          ) : null
        }
      />
      <DemoDataNotice scope="Danh sách khách hàng" />

      <Card>
        <div className="space-y-4 p-4">
          <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_12rem_12rem]">
            <div className="space-y-1.5">
              <Label htmlFor="customer-search">Tìm khách</Label>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                <Input
                  id="customer-search"
                  type="search"
                  className="pl-9"
                  placeholder="Tên, mã hoặc số điện thoại"
                  value={searchText}
                  onChange={(event) => setSearchText(event.target.value)}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="customer-group">Nhóm khách</Label>
              <Select value={group} onValueChange={(value) => updateParams({ group: value === 'ALL' ? null : value })}>
                <SelectTrigger id="customer-group"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">Tất cả nhóm</SelectItem>
                  <SelectItem value="LE">Khách lẻ (LE)</SelectItem>
                  <SelectItem value="QUAN">Khách quán (QUAN)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="customer-status">Trạng thái</Label>
              <Select value={status} onValueChange={(value) => updateParams({ status: value === 'ALL' ? null : value })}>
                <SelectTrigger id="customer-status"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">Tất cả</SelectItem>
                  <SelectItem value="HOAT_DONG">Đang giao dịch</SelectItem>
                  <SelectItem value="NGUNG">Ngừng giao dịch</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
            {([
              { id: 'filter-debt', label: 'Có công nợ', checked: hasDebt, key: 'debt' },
              { id: 'filter-overdue', label: 'Nợ quá hạn', checked: overdue, key: 'overdue' },
              { id: 'filter-shell', label: 'Đang mượn vỏ', checked: borrowingShell, key: 'shell' },
            ] as const).map((filter) => (
              <div key={filter.id} className="flex items-center gap-2">
                <Checkbox id={filter.id} checked={filter.checked} onCheckedChange={(checked) => updateParams({ [filter.key]: checked === true ? '1' : null })} />
                <Label htmlFor={filter.id} className="font-medium">{filter.label}</Label>
              </div>
            ))}
            {hasFilter ? (
              <Button variant="ghost" size="sm" onClick={clearFilters} className="ml-auto">
                <X className="h-4 w-4" aria-hidden="true" /> Xóa bộ lọc
              </Button>
            ) : null}
          </div>
        </div>

        <div aria-live="polite" aria-busy={loadStatus === 'loading'}>
          {loadStatus === 'error' && !data ? (
            <ErrorState error={error} onRetry={reload} />
          ) : !data ? (
            <LoadingBlock label="Đang tải danh sách khách…" />
          ) : data.total === 0 ? (
            hasFilter ? (
              <EmptyState
                icon={SearchX}
                title="Không có khách nào khớp bộ lọc"
                description="Thử bỏ bớt điều kiện lọc hoặc tìm bằng từ khóa khác."
                action={<Button variant="outline" onClick={clearFilters}>Xóa bộ lọc</Button>}
              />
            ) : (
              <EmptyState
                icon={Users}
                title="Chưa có khách hàng"
                description="Thêm khách đầu tiên để bắt đầu theo dõi công nợ, vỏ và giá thỏa thuận."
                action={capabilities.canCreate ? <Button asChild><Link to={ROUTE_PATHS.customerNew}>Thêm khách hàng</Link></Button> : undefined}
              />
            )
          ) : (
            <>
              {loadStatus === 'error' ? <div className="border-t px-4 py-2 text-sm text-destructive" role="alert">Không làm mới được danh sách; đang hiển thị dữ liệu trước đó. <Button variant="link" size="sm" onClick={reload}>Thử lại</Button></div> : null}
              <Table className={loadStatus === 'loading' ? 'opacity-60 transition-opacity' : undefined}>
                <TableHeader>
                  <TableRow>
                    <TableHead>Mã</TableHead>
                    <TableHead>Khách hàng</TableHead>
                    <TableHead>Nhóm</TableHead>
                    <TableHead>Điện thoại</TableHead>
                    <TableHead className="text-right">Tổng nợ</TableHead>
                    <TableHead className="text-right">Hạn mức</TableHead>
                    <TableHead className="text-right">Vỏ mượn</TableHead>
                    <TableHead className="text-right">Cọc vỏ</TableHead>
                    <TableHead>Trạng thái</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.items.map((customer) => {
                    const detailPath = ROUTE_PATHS.customerDetail(customer.id)
                    const overLimit = customer.credit.allowCredit && customer.totalDebt > customer.credit.creditLimit
                    return (
                      <TableRow key={customer.id} className="cursor-pointer" onClick={() => navigate(detailPath)}>
                        <TableCell className="whitespace-nowrap font-mono text-xs">
                          {customer.code}
                          {customer.isDemo ? <Badge variant="warning" className="ml-2">Demo</Badge> : null}
                        </TableCell>
                        <TableCell className="min-w-48 font-semibold">
                          <Link to={detailPath} className="text-primary hover:underline" onClick={(event) => event.stopPropagation()}>{customer.name}</Link>
                        </TableCell>
                        <TableCell><StatusBadge status={customer.group} /></TableCell>
                        <TableCell className="whitespace-nowrap tabular-nums">{formatPhone(customer.phone)}</TableCell>
                        <TableCell className="whitespace-nowrap text-right tabular-nums">
                          <span className={customer.totalDebt > 0 ? 'font-semibold' : 'text-muted-foreground'}>{formatVnd(customer.totalDebt)}</span>
                          {customer.overdueDebt > 0 ? <Badge variant="destructive" className="ml-2">Quá hạn {formatVnd(customer.overdueDebt)}</Badge> : null}
                        </TableCell>
                        <TableCell className="whitespace-nowrap text-right tabular-nums">
                          {customer.credit.allowCredit ? (
                            <>
                              {formatVnd(customer.credit.creditLimit)}
                              {overLimit ? <Badge variant="warning" className="ml-2">Vượt hạn mức</Badge> : null}
                            </>
                          ) : (
                            <span className="text-muted-foreground">Không cho nợ</span>
                          )}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">{customer.shellBorrowedCount > 0 ? <span className="font-semibold text-warning">{customer.shellBorrowedCount}</span> : <span className="text-muted-foreground">0</span>}</TableCell>
                        <TableCell className="whitespace-nowrap text-right tabular-nums">{customer.depositHeld > 0 ? formatVnd(customer.depositHeld) : <span className="text-muted-foreground">—</span>}</TableCell>
                        <TableCell><StatusBadge status={customer.status} /></TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
              <Pagination page={data.page} pageSize={data.pageSize} total={data.total} onPageChange={(next) => updateParams({ page: next === 1 ? null : String(next) })} />
            </>
          )}
        </div>
      </Card>
    </div>
  )
}
