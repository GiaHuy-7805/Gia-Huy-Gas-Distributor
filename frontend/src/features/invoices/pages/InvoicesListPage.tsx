import { ArrowDown, ArrowUp, ChevronsUpDown, FileText } from 'lucide-react'
import { useCallback, useEffect, useMemo } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { DemoDataNotice } from '../../../shared/components/DemoDataNotice'
import { Pagination } from '../../../shared/components/Pagination'
import { EmptyState, ErrorState, LoadingRows } from '../../../shared/components/QueryStates'
import { invoiceDetailPath, orderDetailPath } from '../../../shared/config/paths'
import { useAsyncData } from '../../../shared/hooks/useAsyncData'
import { formatDateTime, formatVnd } from '../../../shared/utils/format'
import { Badge, Button, Card, cn, StatusBadge, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../../shared/ui'
import { PreviewViewerSwitch } from '../../auth/preview/PreviewViewerSwitch'
import { useCurrentViewer } from '../../auth/preview/useCurrentViewer'
import { InvoiceFilters } from '../components/InvoiceFilters'
import { invoicePolicy } from '../permissions'
import { countActiveInvoiceFilters, DEFAULT_INVOICE_QUERY, PAGE_SIZE_OPTIONS, parseInvoiceQuery, toInvoiceSearchParams } from '../services/invoiceQuery'
import { invoiceService } from '../services/invoiceService'
import type { InvoiceListQuery, InvoiceSortField } from '../types'

function SortHead({ field, label, query, onSort, right }: { field: InvoiceSortField; label: string; query: InvoiceListQuery; onSort: (field: InvoiceSortField) => void; right?: boolean }) {
  const active = query.sortBy === field
  const Icon = !active ? ChevronsUpDown : query.sortDir === 'asc' ? ArrowUp : ArrowDown
  return (
    <TableHead aria-sort={!active ? 'none' : query.sortDir === 'asc' ? 'ascending' : 'descending'} className={right ? 'text-right' : undefined}>
      <button type="button" onClick={() => onSort(field)} className={cn('inline-flex items-center gap-1 rounded-sm uppercase tracking-wide hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring', active && 'text-foreground')}>
        {label}<Icon className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
    </TableHead>
  )
}

/** WF-13 · Danh sách hóa đơn đã phát hành (UC-13, BR-19, BR-20, BR-21). */
export function InvoicesListPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const query = useMemo(() => parseInvoiceQuery(searchParams), [searchParams])
  const { user, viewer, isPreview, previewKey } = useCurrentViewer()
  const ownScope = invoicePolicy.isOwnDeliveryScope(user)
  const key = JSON.stringify([query, viewer?.id, viewer?.roles])

  const list = useAsyncData(() => (viewer ? invoiceService.list(query, viewer) : Promise.reject(new Error('Chưa đăng nhập.'))), key, { enabled: viewer !== null, errorMessage: 'Không tải được danh sách hóa đơn.' })
  const sellers = useAsyncData(() => (viewer ? invoiceService.listSellers(viewer) : Promise.resolve([])), `sellers|${viewer?.id}|${viewer?.roles.join(',')}`, { enabled: viewer !== null })

  const update = useCallback((patch: Partial<InvoiceListQuery>, resetPage = true) => {
    setSearchParams((previous) => toInvoiceSearchParams({ ...parseInvoiceQuery(previous), ...patch, ...(resetPage ? { page: 1 } : {}) }))
  }, [setSearchParams])
  const clear = useCallback(() => update({ ...DEFAULT_INVOICE_QUERY, sortBy: query.sortBy, sortDir: query.sortDir, pageSize: query.pageSize }), [update, query.sortBy, query.sortDir, query.pageSize])
  const sort = (field: InvoiceSortField) => update({ sortBy: field, sortDir: query.sortBy === field && query.sortDir === 'desc' ? 'asc' : 'desc' })

  const result = list.state.phase === 'ready' ? list.state.data : null
  const filtersActive = countActiveInvoiceFilters(query) > 0

  // Về trang cuối hợp lệ nếu URL trỏ vượt số trang.
  useEffect(() => {
    if (result && result.total > 0 && result.items.length === 0 && query.page > 1) update({ page: Math.max(1, Math.ceil(result.total / query.pageSize)) }, false)
  }, [result, query.page, query.pageSize, update])

  return (
    <div className="space-y-4">
      <header>
        <h1 className="text-2xl font-bold tracking-tight">Hóa đơn</h1>
        <p className="text-sm text-muted-foreground">
          {ownScope ? 'Hóa đơn của các đơn được giao cho bạn.' : 'Hóa đơn được phát hành khi đơn hoàn thành. Hóa đơn đã phát hành chỉ xem và in, không sửa được.'}
        </p>
      </header>
      <DemoDataNotice>Hóa đơn dưới đây là dữ liệu mẫu suy ra từ đơn mẫu; đơn hoàn thành trong phiên này cũng xuất hiện ở đây và mất khi tải lại trang.</DemoDataNotice>
      {isPreview ? <PreviewViewerSwitch previewKey={previewKey} /> : null}

      {!viewer ? (
        <Card className="p-8 text-center text-sm text-muted-foreground">Bạn cần đăng nhập để xem hóa đơn.</Card>
      ) : (
        <Card className="overflow-hidden">
          <InvoiceFilters query={query} sellers={sellers.state.phase === 'ready' ? sellers.state.data : []} onChange={update} onClear={clear} />
          <div className="border-t">
            {list.state.phase === 'loading' ? <LoadingRows label="Đang tải danh sách hóa đơn" rows={8} /> : null}
            {list.state.phase === 'error' ? <ErrorState title="Không tải được danh sách hóa đơn" message={list.state.message} onRetry={list.reload} /> : null}
            {result && result.total === 0 ? (
              <EmptyState icon={FileText} title={filtersActive ? 'Không có hóa đơn nào khớp bộ lọc' : 'Chưa có hóa đơn nào'}
                description={filtersActive ? 'Thử bỏ bớt điều kiện lọc hoặc đổi từ khóa.' : ownScope ? 'Hóa đơn xuất hiện khi đơn được giao cho bạn hoàn thành.' : 'Hóa đơn xuất hiện khi một đơn được hoàn thành.'}
                action={filtersActive ? <Button variant="outline" onClick={clear}>Xóa bộ lọc</Button> : undefined} />
            ) : null}
            {result && result.items.length > 0 ? (
              <>
                <div className={cn('transition-opacity duration-normal', list.state.phase === 'ready' && list.state.refreshing && 'opacity-60')}>
                  <Table className="min-w-[1080px]">
                    <TableHeader>
                      <TableRow className="hover:bg-transparent">
                        <SortHead field="number" label="Số hóa đơn" query={query} onSort={sort} />
                        <SortHead field="issuedAt" label="Ngày phát hành" query={query} onSort={sort} />
                        <TableHead>Mã đơn</TableHead>
                        <TableHead>Khách hàng</TableHead>
                        <TableHead>Người bán</TableHead>
                        <SortHead field="totalAmount" label="Tổng tiền" query={query} onSort={sort} right />
                        <TableHead>Thanh toán</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {result.items.map((invoice) => (
                        <TableRow key={invoice.id}>
                          <TableCell className="whitespace-nowrap">
                            <Link to={invoiceDetailPath(invoice.id)} className="font-mono text-xs font-semibold text-primary underline-offset-4 hover:underline">{invoice.number}</Link>
                            {invoice.order.status === 'HUY' ? <Badge variant="destructive" className="ml-2">Đơn đã hủy</Badge> : null}
                          </TableCell>
                          <TableCell className="whitespace-nowrap text-muted-foreground">{formatDateTime(invoice.issuedAt)}</TableCell>
                          <TableCell><Link to={orderDetailPath(invoice.order.id)} className="whitespace-nowrap font-mono text-xs text-primary underline-offset-4 hover:underline">{invoice.order.code}</Link></TableCell>
                          <TableCell className="min-w-48">
                            <div className="flex items-center gap-2"><span className="whitespace-nowrap font-medium">{invoice.customer.name}</span><StatusBadge status={invoice.customer.group} /></div>
                            <span className="text-xs text-muted-foreground">{invoice.customer.phone}</span>
                          </TableCell>
                          <TableCell className="whitespace-nowrap">{invoice.seller.fullName}{invoice.seller.employmentEnded ? <span className="ml-1 text-xs text-muted-foreground">(đã nghỉ)</span> : null}</TableCell>
                          <TableCell className="whitespace-nowrap text-right font-semibold tabular-nums">{formatVnd(invoice.totalAmount)}</TableCell>
                          <TableCell>
                            <span className="text-sm">{invoice.paymentMethodSummary}</span>
                            {invoice.paymentStatus ? <span className="mt-1 block"><StatusBadge status={invoice.paymentStatus} /></span> : null}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
                <Pagination page={query.page} pageSize={query.pageSize} total={result.total} unit="hóa đơn" pageSizeOptions={PAGE_SIZE_OPTIONS} onPageChange={(page) => update({ page }, false)} onPageSizeChange={(pageSize) => update({ pageSize })} />
              </>
            ) : null}
          </div>
        </Card>
      )}
    </div>
  )
}
