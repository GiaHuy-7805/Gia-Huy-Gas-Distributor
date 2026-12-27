import { Plus, Search, SearchX, Users, X } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { PageHeader } from '../../../shared/components/PageHeader'
import { Pagination } from '../../../shared/components/Pagination'
import { EmptyState, ErrorState, LoadingBlock } from '../../../shared/components/StateBlocks'
import { ForbiddenPage } from '../../../shared/components/StatusPages'
import { ROUTE_PATHS } from '../../../shared/config/paths'
import { useAsyncResource } from '../../../shared/hooks/useAsyncResource'
import {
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
import { formatQuantity, formatVnd } from '../../../shared/utils/format'
import { useActor } from '../../auth/useActor'
import { CustomerDrawer, type DrawerTab } from '../components/hub/CustomerDrawer'
import { DueDate } from '../components/hub/DueDate'
import { loadNearestDueDates } from '../components/hub/nearestDueDates'
import { RowMenu } from '../components/hub/RowMenu'
import { getCustomerCapabilities } from '../permissions'
import { formatPhone } from '../rules'
import { customerService } from '../services/customerService'
import { CUSTOMER_GROUPS, type CustomerListQuery } from '../types'

const PAGE_SIZE = 10
const PAGE_SIZE_OPTIONS = [10, 20, 50] as const

function parseQuery(params: URLSearchParams): CustomerListQuery {
  const group = params.get('group')
  const status = params.get('status')
  const page = Number(params.get('page'))
  const rawSize = Number(params.get('pageSize'))
  const pageSize = PAGE_SIZE_OPTIONS.includes(rawSize as (typeof PAGE_SIZE_OPTIONS)[number]) ? rawSize : PAGE_SIZE
  return {
    q: params.get('q') ?? '',
    group: CUSTOMER_GROUPS.find((item) => item === group) ?? 'ALL',
    status: status === 'HOAT_DONG' || status === 'NGUNG' ? status : 'ALL',
    hasDebt: params.get('debt') === '1',
    overdue: params.get('overdue') === '1',
    borrowingShell: params.get('shell') === '1',
    page: Number.isInteger(page) && page > 0 ? page : 1,
    pageSize,
  }
}

/** `tab=shells` được nhận như `containers`. */
function parseTab(value: string | null): DrawerTab | null {
  if (value === 'debts' || value === 'orders' || value === 'containers') return value
  return value === 'shells' ? 'containers' : null
}

/**
 * UC-05 · Trang Khách hàng gộp Công nợ và Vỏ bình. Bộ lọc, khách đang mở (`customer`) và tab (`tab`) nằm trong URL.
 * Cho phép thêm khách hàng mới trực tiếp tại `/customers/new` (song song với tạo nhanh ngay trong màn hình Tạo đơn).
 */
export function CustomerListPage() {
  const actor = useActor()
  const capabilities = getCustomerCapabilities(actor)
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const query = parseQuery(params)
  const [searchText, setSearchText] = useState(query.q)
  const selectedId = params.get('customer')
  const tab = parseTab(params.get('tab'))
  const openerRef = useRef<HTMLElement | null>(null)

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
          // Mở/đóng ngăn chi tiết không làm mất trang đang xem.
          if (!('page' in changes) && !('customer' in changes) && !('tab' in changes)) next.delete('page')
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

  // Link cũ tới Công nợ / Vỏ bình chuyển về đây chỉ mang `?tab=`: đổi thành bộ lọc tương ứng.
  useEffect(() => {
    if (selectedId || !tab) return
    updateParams({ tab: null, ...(tab === 'debts' ? { debt: '1' } : tab === 'containers' ? { shell: '1' } : {}) })
  }, [selectedId, tab, updateParams])

  const load = useCallback(
    () => customerService.list({ q, group, status, hasDebt, overdue, borrowingShell, page, pageSize }),
    [q, group, status, hasDebt, overdue, borrowingShell, page, pageSize],
  )
  const { status: loadStatus, data, error, reload } = useAsyncResource(load)

  const canViewDebts = capabilities.canViewDebts
  const loadDueDates = useCallback(
    () => (canViewDebts ? loadNearestDueDates() : Promise.resolve(new Map<string, string>())),
    [canViewDebts],
  )
  const dueDates = useAsyncResource(loadDueDates)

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

  const openCustomer = (customerId: string, initialTab: DrawerTab) => {
    openerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    updateParams({ customer: customerId, tab: initialTab })
  }
  const defaultTab: DrawerTab = borrowingShell ? 'containers' : 'debts'

  return (
    <div className="space-y-4">
      <PageHeader
        title="Khách hàng"
        actions={
          capabilities.canCreate ? (
            <Button asChild>
              <Link to={ROUTE_PATHS.customerNew}>
                <Plus className="h-4 w-4" aria-hidden="true" />
                Thêm khách hàng
              </Link>
            </Button>
          ) : undefined
        }
      />

      <Card>
        <div className="space-y-3.5 p-3.5 sm:space-y-4 sm:p-4">
          <div className="grid grid-cols-2 gap-2.5 md:grid-cols-[minmax(0,1fr)_12rem_12rem] md:gap-3">
            <div className="col-span-2 space-y-1.5 md:col-span-1">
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
                  <SelectItem value="VANG_LAI">Khách vãng lai (VANG_LAI)</SelectItem>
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
                description="Khách mới được tạo khi lập đơn."
              />
            )
          ) : (
            <>
              {loadStatus === 'error' ? <div className="border-t px-4 py-2 text-sm text-destructive" role="alert">Không làm mới được danh sách; đang hiển thị dữ liệu trước đó. <Button variant="link" size="sm" onClick={reload}>Thử lại</Button></div> : null}
              <Table className={loadStatus === 'loading' ? 'opacity-60 transition-opacity' : undefined}>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="w-12 text-center">STT</TableHead>
                    <TableHead>Khách hàng</TableHead>
                    <TableHead>Nhóm</TableHead>
                    <TableHead className="text-right">Nợ hiện tại</TableHead>
                    <TableHead className="text-right">Vỏ đang mượn</TableHead>
                    <TableHead>Hạn gần nhất</TableHead>
                    <TableHead className="w-12 text-right"><span className="sr-only">Thao tác</span></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.items.map((customer, index) => {
                    const due = dueDates.data?.get(customer.id)
                    const stt = (data.page - 1) * data.pageSize + index + 1
                    return (
                      <TableRow key={customer.id} className="cursor-pointer" onClick={() => openCustomer(customer.id, defaultTab)}>
                        <TableCell className="text-center text-xs tabular-nums text-muted-foreground">{stt}</TableCell>
                        <TableCell className="min-w-56">
                          <div className="flex items-center gap-2 whitespace-nowrap">
                            {/* Bấm thường: mở ngăn chi tiết. Ctrl/⌘/Shift + bấm: mở hồ sơ đầy đủ theo liên kết. */}
                            <Link
                              to={ROUTE_PATHS.customerDetail(customer.id)}
                              className="rounded-sm font-semibold text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                              onClick={(event) => {
                                event.stopPropagation()
                                if (event.ctrlKey || event.metaKey || event.shiftKey) return
                                event.preventDefault()
                                openCustomer(customer.id, defaultTab)
                              }}
                            >
                              {customer.name}
                            </Link>
                            {customer.status === 'NGUNG' ? <StatusBadge status={customer.status} /> : null}
                          </div>
                          <p className="whitespace-nowrap text-xs tabular-nums text-muted-foreground">{formatPhone(customer.phone)}</p>
                        </TableCell>
                        <TableCell><StatusBadge status={customer.group} /></TableCell>
                        <TableCell className="whitespace-nowrap text-right tabular-nums">
                          <span className={customer.totalDebt > 0 ? 'font-semibold' : 'text-muted-foreground'}>{formatVnd(customer.totalDebt)}</span>
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {customer.shellBorrowedCount > 0
                            ? <span className="font-semibold text-warning">{formatQuantity(customer.shellBorrowedCount)}</span>
                            : <span className="text-muted-foreground">{customer.group === 'VANG_LAI' ? '—' : 0}</span>}
                        </TableCell>
                        <TableCell className="whitespace-nowrap">
                          {due ? <DueDate value={due} /> : <span className="text-muted-foreground">{dueDates.status === 'error' ? 'Không tải được' : '—'}</span>}
                        </TableCell>
                        <TableCell>
                          <RowMenu
                            items={[
                              { id: 'view', label: 'Xem', onSelect: () => openCustomer(customer.id, defaultTab) },
                              ...(capabilities.canEdit ? [{ id: 'edit', label: 'Sửa thông tin khách', onSelect: () => navigate(ROUTE_PATHS.customerEdit(customer.id)) }] : []),
                              { id: 'profile', label: 'Hồ sơ đầy đủ', onSelect: () => navigate(ROUTE_PATHS.customerDetail(customer.id)) },
                            ]}
                          />
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
              <Pagination
                page={data.page}
                pageSize={data.pageSize}
                total={data.total}
                unit="khách hàng"
                pageSizeOptions={PAGE_SIZE_OPTIONS}
                onPageChange={(next) => updateParams({ page: next === 1 ? null : String(next) })}
                onPageSizeChange={(next) => updateParams({ pageSize: next === PAGE_SIZE ? null : String(next) })}
              />
            </>
          )}
        </div>
      </Card>

      {selectedId ? (
        <CustomerDrawer
          key={selectedId}
          customerId={selectedId}
          tab={tab ?? defaultTab}
          onTabChange={(next) => updateParams({ tab: next })}
          onClose={() => updateParams({ customer: null, tab: null })}
          onChanged={() => {
            reload()
            dueDates.reload()
          }}
          actor={actor}
          capabilities={capabilities}
          returnFocus={() => openerRef.current?.focus()}
        />
      ) : null}
    </div>
  )
}
