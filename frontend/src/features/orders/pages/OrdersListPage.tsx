import { PackageSearch, Plus, RefreshCw, TriangleAlert } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { DemoDataNotice } from '../../../shared/components/DemoDataNotice'
import { Pagination } from '../../../shared/components/Pagination'
import { ROUTE_PATHS } from '../../../shared/config/paths'
import { Button, Card, Toast, ToastDescription, ToastProvider, ToastTitle, ToastViewport } from '../../../shared/ui'
import { AssignShipperDialog } from '../components/AssignShipperDialog'
import { CompleteOrderFromList } from '../components/CompleteOrderFromList'
import { ConfirmPaymentDialog } from '../components/ConfirmPaymentDialog'
import { ConfirmPayoutDialog } from '../components/ConfirmPayoutDialog'
import { ConfirmShellDialog } from '../components/ConfirmShellDialog'
import { ReturnShellDialog } from '../components/ReturnShellDialog'
import { OrderFilters } from '../components/OrderFilters'
import type { OrderRowAction } from '../components/OrderRowActions'
import { OrdersTable, OrdersTableSkeleton } from '../components/OrdersTable'
import { PreviewViewerSwitch } from '../../auth/preview/PreviewViewerSwitch'
import { useCurrentViewer } from '../../auth/preview/useCurrentViewer'
import { useOrderList } from '../hooks/useOrderList'
import { orderPolicy } from '../permissions'
import { countActiveFilters, DEFAULT_ORDER_QUERY, PAGE_SIZE_OPTIONS, parseOrderQuery, toOrderSearchParams } from '../services/orderQuery'
import { orderRecordsService } from '../services/orderRecordsService'
import { formatVnd } from '../../../shared/utils/format'
import type { OrderFilterOptions, OrderListQuery, OrderSortField, OrderSummary } from '../types'

/** WF-10 · Danh sách đơn (UC-13, UC-19, UC-25). */
export function OrdersListPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const query = useMemo(() => parseOrderQuery(searchParams), [searchParams])
  const { user, viewer, isPreview, previewKey } = useCurrentViewer()
  const { state, reload } = useOrderList(query, viewer)
  const [options, setOptions] = useState<OrderFilterOptions | null>(null)

  const showPayments = orderPolicy.canViewPayments(user)
  const canManage = orderPolicy.canManageFulfillment(user)
  const [rowAction, setRowAction] = useState<{ action: OrderRowAction; order: OrderSummary } | null>(null)
  const [toast, setToast] = useState<{ title: string; description: string } | null>(null)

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
      setSearchParams((previous) => toOrderSearchParams({ ...parseOrderQuery(previous), ...patch, ...(resetPage ? { page: 1 } : {}) }), { replace: false })
    },
    [setSearchParams],
  )
  const clearFilters = useCallback(() => {
    update({ ...DEFAULT_ORDER_QUERY, sortBy: query.sortBy, sortDir: query.sortDir, pageSize: query.pageSize })
  }, [update, query.sortBy, query.sortDir, query.pageSize])

  const changeSort = (field: OrderSortField) => {
    update({ sortBy: field, sortDir: query.sortBy === field && query.sortDir === 'desc' ? 'asc' : 'desc' })
  }

  const openAction = useCallback((action: OrderRowAction, order: OrderSummary) => setRowAction({ action, order }), [])
  const closeAction = useCallback(() => setRowAction(null), [])
  /** Sau mỗi thao tác: đóng hộp thoại, báo kết quả và tải lại danh sách để số liệu khớp với kho. */
  const finishAction = (title: string, description: string) => {
    setRowAction(null)
    setToast({ title, description })
    reload()
  }
  const showLoadError = useCallback((message: string) => setToast({ title: 'Không mở được hộp thoại', description: message }), [])

  const filtersActive = countActiveFilters(query) > 0
  const result = state.phase === 'ready' ? state.result : null

  // Về trang cuối hợp lệ nếu URL trỏ vượt số trang (ví dụ sau khi lọc).
  useEffect(() => {
    if (result && result.total > 0 && result.items.length === 0 && query.page > 1) {
      update({ page: Math.max(1, Math.ceil(result.total / query.pageSize)) }, false)
    }
  }, [result, query.page, query.pageSize, update])

  return (
    <ToastProvider duration={5000}>
    <div className="space-y-4">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Danh sách đơn</h1>
          <p className="text-sm text-muted-foreground">
            Tra cứu đơn theo khách, thời gian, người bán, người giao, vỏ và thanh toán.
          </p>
        </div>
        {orderPolicy.canCreate(user) ? (
          <Button asChild>
            <Link to={ROUTE_PATHS.orderCreate}><Plus className="h-4 w-4" aria-hidden="true" />Tạo đơn mới</Link>
          </Button>
        ) : null}
      </header>

      <DemoDataNotice>Danh sách đơn dưới đây là dữ liệu mẫu; gán người giao, xác nhận vỏ, xác nhận tiền, trả khách, hoàn thành và hủy đơn chỉ thay đổi trong phiên này và mất khi tải lại trang.</DemoDataNotice>
      {isPreview ? <PreviewViewerSwitch previewKey={previewKey} /> : null}

      {!viewer ? (
        <Card className="p-8 text-center text-sm text-muted-foreground">Bạn cần đăng nhập để xem danh sách đơn hàng.</Card>
      ) : (
        <Card className="overflow-hidden">
          <OrderFilters query={query} options={options} showShipperFilter onChange={update} onClear={clearFilters} />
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
                <OrdersTable orders={result.items} query={query} onSort={changeSort} showPayments={showPayments} refreshing={state.refreshing} onAction={canManage ? openAction : undefined} />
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

      {viewer && rowAction?.action === 'assign' ? (
        <AssignShipperDialog key={rowAction.order.id} order={rowAction.order} viewer={viewer} onClose={closeAction}
          onAssigned={(updated) => finishAction('Đã lưu người giao', updated.shipper ? `Đơn ${updated.code} giao bởi ${updated.shipper.fullName}.` : `Đơn ${updated.code} chuyển sang bán tại cửa hàng.`)} />
      ) : null}
      {viewer && rowAction?.action === 'shell' ? (
        <ConfirmShellDialog key={rowAction.order.id} order={rowAction.order} viewer={viewer} onClose={closeAction}
          onConfirmed={(updated) => finishAction('Đã xác nhận vỏ', updated.storePayoutAmount > 0 ? `Đơn ${updated.code}: khách không phải trả thêm, cửa hàng trả khách ${formatVnd(updated.storePayoutAmount)}.` : `Đơn ${updated.code}: tổng phải thu ${formatVnd(updated.totalAmount)}.`)} />
      ) : null}
      {viewer && rowAction?.action === 'return' ? (
        <ReturnShellDialog key={rowAction.order.id} order={rowAction.order} viewer={viewer} onClose={closeAction}
          onReturned={(updated) => finishAction('Đã thu hồi vỏ', `Đơn ${updated.code} đã được cập nhật.`)} />
      ) : null}
      {viewer && rowAction?.action === 'payment' ? (
        <ConfirmPaymentDialog key={rowAction.order.id} order={rowAction.order} viewer={viewer} onClose={closeAction}
          onConfirmed={(updated) => finishAction('Đã xác nhận tiền', updated.debtAmount > 0 ? `Đơn ${updated.code}: đã thu ${formatVnd(updated.paidAmount)}, còn nợ ${formatVnd(updated.debtAmount)}.` : `Đơn ${updated.code}: đã thu đủ ${formatVnd(updated.paidAmount)}.`)} />
      ) : null}
      {viewer && rowAction?.action === 'payout' ? (
        <ConfirmPayoutDialog key={rowAction.order.id} order={rowAction.order} viewer={viewer} onClose={closeAction}
          onConfirmed={(updated) => finishAction('Đã xác nhận trả khách', `Đơn ${updated.code}: đã trả khách ${formatVnd(updated.storePayout?.confirmedAmount ?? 0)}.`)} />
      ) : null}
      {viewer && rowAction?.action === 'complete' ? (
        <CompleteOrderFromList key={rowAction.order.id} order={rowAction.order} viewer={viewer} onClose={closeAction} onLoadError={showLoadError}
          onCompleted={(updated) => finishAction('Đã hoàn thành đơn', `Đơn ${updated.code} đã hoàn thành${updated.invoice ? `, hóa đơn ${updated.invoice.number}` : ''}.`)} />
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