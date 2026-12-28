import { PackageSearch, Plus, RefreshCw, TriangleAlert } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { Pagination } from '../../../shared/components/Pagination'
import { orderDetailPath } from '../../../shared/config/paths'
import { Button, Card, Toast, ToastDescription, ToastProvider, ToastTitle, ToastViewport } from '../../../shared/ui'
import { ConfirmOrderDialog } from '../components/ConfirmOrderDialog'
import { DeleteDraftDialog } from '../components/DeleteDraftDialog'
import { InvoiceDialog } from '../components/InvoiceDialog'
import { OrderFilters } from '../components/OrderFilters'
import { OrderForm } from '../components/OrderForm'
import { OrdersTable, OrdersTableSkeleton, type OrderRowAction } from '../components/OrdersTable'
import { PreviewViewerSwitch } from '../../auth/preview/PreviewViewerSwitch'
import { useCurrentViewer } from '../../auth/preview/useCurrentViewer'
import { useOrderList } from '../hooks/useOrderList'
import { useVietnamToday } from '../hooks/useVietnamToday'
import { orderPolicy } from '../permissions'
import { countActiveFilters, DEFAULT_ORDER_QUERY, PAGE_SIZE_OPTIONS, parseOrderQuery, toOrderSearchParams } from '../services/orderQuery'
import { orderRecordsService } from '../services/orderRecordsService'
import type { OrderFilterOptions, OrderListQuery, OrderSortField, OrderSummary } from '../types'

/** Trang Đơn hàng: tạo, tra cứu, xác nhận. `?create=1` mở form tạo, `?edit=<id>` sửa nháp. */
export function OrdersListPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const today = useVietnamToday()
  // Chưa đụng bộ lọc ngày thì luôn là hôm nay (tự nhảy ngày qua nửa đêm).
  const query = useMemo(() => {
    const parsed = parseOrderQuery(searchParams)
    return searchParams.has('from') || searchParams.has('to') ? parsed : { ...parsed, dateFrom: today, dateTo: today }
  }, [searchParams, today])
  const navigate = useNavigate()
  const location = useLocation()
  const creating = searchParams.get('create') === '1'
  const editId = searchParams.get('edit')
  const initialCustomerId = creating ? searchParams.get('customerId') : null
  const initialProductId = creating ? searchParams.get('productId') : null
  const { user, viewer, isPreview, previewKey } = useCurrentViewer()
  const { state, reload } = useOrderList(query, viewer)
  const [options, setOptions] = useState<OrderFilterOptions | null>(null)

  const showPayments = orderPolicy.canViewPayments(user)
  const [rowAction, setRowAction] = useState<{ action: OrderRowAction; order: OrderSummary } | null>(null)
  const [toast, setToast] = useState<{ title: string; description: string } | null>(
    () => (location.state as { toast?: { title: string; description: string } } | null)?.toast ?? null,
  )

  useEffect(() => {
    const incoming = (location.state as { toast?: { title: string; description: string } } | null)?.toast
    if (!incoming) return
    setToast(incoming)
    navigate(`${location.pathname}${location.search}`, { replace: true, state: null })
  }, [location.pathname, location.search, location.state, navigate])

  useEffect(() => {
    if (!viewer) return
    let cancelled = false
    orderRecordsService.getFilterOptions(viewer).then((result) => {
      if (!cancelled) setOptions(result)
    }).catch(() => {
      // Thiếu danh sách lọc không chặn trang; các ô chọn người bán/người giao sẽ trống.
      if (!cancelled) setOptions(null)
    })
    return () => { cancelled = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewer?.id])

  const update = useCallback(
    (patch: Partial<OrderListQuery>, resetPage = true) => {
      setSearchParams((previous) => {
        const next = { ...parseOrderQuery(previous), ...patch, ...(resetPage ? { page: 1 } : {}) }
        const params = toOrderSearchParams(next)
        const touchesDate = 'dateFrom' in patch || 'dateTo' in patch
        if (touchesDate || previous.has('from') || previous.has('to')) {
          const current = previous.has('from') || previous.has('to') ? parseOrderQuery(previous) : { dateFrom: today, dateTo: today }
          params.set('from', patch.dateFrom ?? current.dateFrom)
          params.set('to', patch.dateTo ?? current.dateTo)
        }
        return params
      })
    },
    [setSearchParams, today],
  )
  /** Xóa bộ lọc: trở về mặc định, ngày lại là hôm nay. */
  const clearFilters = useCallback(() => {
    setSearchParams(toOrderSearchParams({ ...DEFAULT_ORDER_QUERY, sortBy: query.sortBy, sortDir: query.sortDir, pageSize: query.pageSize }))
  }, [setSearchParams, query.sortBy, query.sortDir, query.pageSize])

  const changeSort = (field: OrderSortField) => {
    update({ sortBy: field, sortDir: query.sortBy === field && query.sortDir === 'desc' ? 'asc' : 'desc' })
  }

  const openAction = useCallback((action: OrderRowAction, order: OrderSummary) => {
    if (action === 'view') navigate(orderDetailPath(order.id))
    else if (action === 'edit') setSearchParams({ edit: order.id })
    else setRowAction({ action, order })
  }, [navigate, setSearchParams])
  const closeAction = useCallback(() => setRowAction(null), [])
  const finishAction = (title: string, description: string) => {
    setRowAction(null)
    setToast({ title, description })
    reload()
  }
  const closeForm = () => setSearchParams({})

  const filtersActive = countActiveFilters(parseOrderQuery(searchParams)) > 0
  const result = state.phase === 'ready' ? state.result : null

  // Về trang cuối hợp lệ nếu URL trỏ vượt số trang (ví dụ sau khi lọc).
  useEffect(() => {
    if (result && result.total > 0 && result.items.length === 0 && query.page > 1) {
      update({ page: Math.max(1, Math.ceil(result.total / query.pageSize)) }, false)
    }
  }, [result, query.page, query.pageSize, update])

  const showingForm = Boolean((creating || editId) && viewer && orderPolicy.canCreate(user))

  return (
    <ToastProvider duration={5000}>
    <div className={showingForm ? 'space-y-3' : 'space-y-4'}>
      {!showingForm ? (
        <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Đơn hàng</h1>
            <p className="mt-0.5 text-sm text-muted-foreground">Nhấn trực tiếp vào đơn hàng để xem chi tiết, xác nhận hoặc in hóa đơn.</p>
          </div>
          {orderPolicy.canCreate(user) ? (
            <Button type="button" onClick={() => setSearchParams({ create: '1' })}><Plus className="h-4 w-4" aria-hidden="true" />Tạo đơn</Button>
          ) : null}
        </header>
      ) : null}

      {isPreview ? <PreviewViewerSwitch previewKey={previewKey} /> : null}

      {!viewer ? (
        <Card className="p-8 text-center text-sm text-muted-foreground">Bạn cần đăng nhập để xem danh sách đơn hàng.</Card>
      ) : (creating || editId) && orderPolicy.canCreate(user) ? (
        <OrderForm key={editId ?? initialCustomerId ?? initialProductId ?? 'new'} viewer={viewer} orderId={editId} initialCustomerId={initialCustomerId} initialProductId={initialProductId} onClose={closeForm}
          onSaved={(order) => {
            closeForm()
            setToast(editId ? { title: 'Đã lưu đơn nháp', description: order.code } : { title: 'Đã tạo đơn nháp', description: `${order.code} · hóa đơn ${order.invoiceNumber} (tạm tính)` })
            reload()
          }} />
      ) : (
        <Card className="overflow-hidden">
          <OrderFilters query={query} options={options} showCancelled={user?.roles.includes('ADMIN') ?? false} activeCount={countActiveFilters(parseOrderQuery(searchParams))} showShipperFilter onChange={update} onClear={clearFilters} />
          <div className="border-t">
            {state.phase === 'loading' ? <OrdersTableSkeleton /> : null}

            {state.phase === 'error' ? (
              <div role="alert" className="flex flex-col items-center gap-3 px-4 py-12 text-center">
                <span className="flex h-12 w-12 items-center justify-center rounded-full bg-destructive/10 text-destructive"><TriangleAlert className="h-5 w-5" aria-hidden="true" /></span>
                <p className="font-semibold">Không tải được danh sách đơn hàng</p>
                <p className="max-w-md text-sm text-muted-foreground">{state.message}</p>
                <Button variant="outline" onClick={reload}><RefreshCw className="h-4 w-4" aria-hidden="true" />Thử lại</Button>
              </div>
            ) : null}

            {result && result.total === 0 ? (
              <div className="flex flex-col items-center gap-3 px-4 py-12 text-center">
                <span className="flex h-12 w-12 items-center justify-center rounded-full bg-secondary text-muted-foreground"><PackageSearch className="h-5 w-5" aria-hidden="true" /></span>
                <p className="font-semibold">{filtersActive ? 'Không có đơn nào khớp bộ lọc' : 'Chưa có đơn hàng nào'}</p>
                <p className="max-w-md text-sm text-muted-foreground">
                  {filtersActive ? 'Thử bỏ bớt điều kiện lọc hoặc đổi từ khóa tìm kiếm.' : 'Đơn mới sẽ xuất hiện ở đây sau khi được lập.'}
                </p>
                {filtersActive ? <Button variant="outline" onClick={clearFilters}>Xóa bộ lọc</Button> : null}
              </div>
            ) : null}

            {state.phase === 'ready' && result && result.items.length > 0 ? (
              <>
                <OrdersTable orders={result.items} query={query} onSort={changeSort} showPayments={showPayments} refreshing={state.refreshing} onAction={openAction} />
                <Pagination
                  page={query.page}
                  pageSize={query.pageSize}
                  total={result.total}
                  pageSizeOptions={PAGE_SIZE_OPTIONS}
                  onPageChange={(page) => update({ page }, false)}
                  onPageSizeChange={(pageSize) => update({ pageSize })}
                />
              </>
            ) : null}
          </div>
        </Card>
      )}

      {viewer && rowAction?.action === 'confirm' ? (
        <ConfirmOrderDialog key={rowAction.order.id} orderId={rowAction.order.id} viewer={viewer} onClose={closeAction}
          onConfirmed={(order, supplement, warnings) => finishAction('Đã xác nhận đơn', [
            `Đơn ${order.code} đã hoàn thành, hóa đơn ${order.invoiceNumber}.`,
            supplement ? `Phần thiếu: đơn ${supplement.code}.` : '',
            ...warnings,
          ].filter(Boolean).join(' '))} />
      ) : null}
      {viewer && rowAction?.action === 'delete' ? (
        <DeleteDraftDialog order={rowAction.order} viewer={viewer} onClose={closeAction} onDeleted={(order) => finishAction('Đã xóa đơn nháp', order.code)} />
      ) : null}
      {viewer && rowAction?.action === 'print' ? (
        <InvoiceDialog
          orderId={rowAction.order.id}
          viewer={viewer}
          open
          autoPrint
          mode={rowAction.order.status === 'HOAN_THANH' ? 'official' : 'provisional'}
          onOpenChange={(open) => { if (!open) closeAction() }}
        />
      ) : null}
    </div>
    <Toast open={toast !== null} onOpenChange={(open) => !open && setToast(null)}>
      <ToastTitle className="text-sm font-semibold">{toast?.title}</ToastTitle>
      <ToastDescription className="mt-1 text-sm text-muted-foreground">{toast?.description}</ToastDescription>
    </Toast>
    <ToastViewport />
    </ToastProvider>
  )
}