import { PlusOutlined, ReloadOutlined } from '@ant-design/icons'
import { App as AntdApp, Button, Card, Empty, Result, Space, Typography } from 'antd'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { orderDetailPath } from '../../../shared/config/paths'
import { PreviewViewerSwitch } from '../../auth/preview/PreviewViewerSwitch'
import { useCurrentViewer } from '../../auth/preview/useCurrentViewer'
import { ConfirmOrderDialog } from '../components/ConfirmOrderDialog'
import { DeleteDraftDialog } from '../components/DeleteDraftDialog'
import { InvoiceDialog } from '../components/InvoiceDialog'
import { OrderFilters } from '../components/OrderFilters'
import { OrderForm } from '../components/OrderForm'
import { OrdersTable, type OrderRowAction } from '../components/OrdersTable'
import { useOrderList } from '../hooks/useOrderList'
import { useVietnamToday } from '../hooks/useVietnamToday'
import { orderPolicy } from '../permissions'
import { countActiveFilters, DEFAULT_ORDER_QUERY, PAGE_SIZE_OPTIONS, parseOrderQuery, toOrderSearchParams } from '../services/orderQuery'
import { orderRecordsService } from '../services/orderRecordsService'
import type { OrderFilterOptions, OrderListQuery, OrderSortField, OrderSummary } from '../types'

/** Trang Đơn hàng chuẩn Ant Design Pro. */
export function OrdersListPage() {
  const { notification } = AntdApp.useApp()
  const [searchParams, setSearchParams] = useSearchParams()
  const today = useVietnamToday()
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
  const [rowAction, setRowAction] = useState<{ action: OrderRowAction; order: OrderSummary } | null>(null)

  const showPayments = orderPolicy.canViewPayments(user)

  useEffect(() => {
    const incoming = (location.state as { toast?: { title: string; description: string } } | null)?.toast
    if (!incoming) return
    notification.success({ message: incoming.title, description: incoming.description })
    navigate(`${location.pathname}${location.search}`, { replace: true, state: null })
  }, [location.pathname, location.search, location.state, navigate, notification])

  useEffect(() => {
    if (!viewer) return
    let cancelled = false
    orderRecordsService
      .getFilterOptions(viewer)
      .then((res) => { if (!cancelled) setOptions(res) })
      .catch(() => { if (!cancelled) setOptions(null) })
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

  const clearFilters = useCallback(() => {
    setSearchParams(toOrderSearchParams({ ...DEFAULT_ORDER_QUERY, sortBy: query.sortBy, sortDir: query.sortDir, pageSize: query.pageSize }))
  }, [setSearchParams, query.sortBy, query.sortDir, query.pageSize])

  const changeSort = (field: OrderSortField) => {
    update({ sortBy: field, sortDir: query.sortBy === field && query.sortDir === 'desc' ? 'asc' : 'desc' })
  }

  const openAction = useCallback(
    (action: OrderRowAction, order: OrderSummary) => {
      if (action === 'view') navigate(orderDetailPath(order.id))
      else if (action === 'edit') setSearchParams({ edit: order.id })
      else setRowAction({ action, order })
    },
    [navigate, setSearchParams],
  )

  const closeAction = useCallback(() => setRowAction(null), [])
  const finishAction = (title: string, description: string) => {
    setRowAction(null)
    notification.success({ message: title, description })
    reload()
  }
  const closeForm = () => setSearchParams({})

  const filtersActive = countActiveFilters(parseOrderQuery(searchParams)) > 0
  const result = state.phase === 'ready' ? state.result : null

  useEffect(() => {
    if (result && result.total > 0 && result.items.length === 0 && query.page > 1) {
      update({ page: Math.max(1, Math.ceil(result.total / query.pageSize)) }, false)
    }
  }, [result, query.page, query.pageSize, update])

  const showingForm = Boolean((creating || editId) && viewer && orderPolicy.canCreate(user))

  return (
    <Space orientation="vertical" size={16} style={{ width: '100%' }}>
      {!showingForm ? (
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <div>
            <Typography.Title level={3} style={{ margin: 0 }}>Đơn hàng</Typography.Title>
            <Typography.Text type="secondary">
              Nhấn trực tiếp vào đơn hàng để xem chi tiết, xác nhận hoặc in hóa đơn.
            </Typography.Text>
          </div>
          {orderPolicy.canCreate(user) ? (
            <Button type="primary" icon={<PlusOutlined />} onClick={() => setSearchParams({ create: '1' })}>
              Tạo đơn
            </Button>
          ) : null}
        </div>
      ) : null}

      {isPreview ? <PreviewViewerSwitch previewKey={previewKey} /> : null}

      {!viewer ? (
        <Card>
          <Empty description="Bạn cần đăng nhập để xem danh sách đơn hàng." />
        </Card>
      ) : showingForm ? (
        <OrderForm
          key={editId ?? initialCustomerId ?? initialProductId ?? 'new'}
          viewer={viewer}
          orderId={editId}
          initialCustomerId={initialCustomerId}
          initialProductId={initialProductId}
          onClose={closeForm}
          onSaved={(order) => {
            closeForm()
            notification.success({
              message: editId ? 'Đã lưu đơn nháp' : 'Đã tạo đơn nháp',
              description: editId ? order.code : `${order.code} · hóa đơn ${order.invoiceNumber} (tạm tính)`,
            })
            reload()
          }}
        />
      ) : (
        <Space orientation="vertical" size={14} style={{ width: '100%' }}>
          <Card size="small">
            <OrderFilters
              query={query}
              options={options}
              showCancelled={user?.roles.includes('ADMIN') ?? false}
              activeCount={countActiveFilters(parseOrderQuery(searchParams))}
              showShipperFilter
              onChange={update}
              onClear={clearFilters}
            />
          </Card>

          <Card styles={{ body: { padding: state.phase === 'error' || (result && result.total === 0) ? 24 : 0 } }}>
            {state.phase === 'error' ? (
              <Result
                status="error"
                title="Không tải được danh sách đơn hàng"
                subTitle={state.message}
                extra={<Button icon={<ReloadOutlined />} onClick={reload}>Thử lại</Button>}
              />
            ) : result && result.total === 0 ? (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description={filtersActive ? 'Không có đơn hàng nào khớp bộ lọc' : 'Chưa có đơn hàng nào'}
              >
                {filtersActive ? <Button onClick={clearFilters}>Xóa bộ lọc</Button> : null}
              </Empty>
            ) : (
              <OrdersTable
                orders={result?.items ?? []}
                query={query}
                total={result?.total ?? 0}
                pageSizeOptions={PAGE_SIZE_OPTIONS}
                onPageChange={(page, pageSize) => update({ page, pageSize }, pageSize !== query.pageSize)}
                onSort={changeSort}
                showPayments={showPayments}
                refreshing={state.phase === 'loading' || (state.phase === 'ready' && state.refreshing)}
                onAction={openAction}
              />
            )}
          </Card>
        </Space>
      )}

      {viewer && rowAction?.action === 'confirm' ? (
        <ConfirmOrderDialog
          key={rowAction.order.id}
          orderId={rowAction.order.id}
          viewer={viewer}
          onClose={closeAction}
          onConfirmed={(order, supplement, warnings) =>
            finishAction(
              'Đã xác nhận đơn',
              [
                `Đơn ${order.code} đã hoàn thành, hóa đơn ${order.invoiceNumber}.`,
                supplement ? `Phần thiếu: đơn ${supplement.code}.` : '',
                ...warnings,
              ]
                .filter(Boolean)
                .join(' '),
            )
          }
        />
      ) : null}

      {viewer && rowAction?.action === 'delete' ? (
        <DeleteDraftDialog
          order={rowAction.order}
          viewer={viewer}
          onClose={closeAction}
          onDeleted={(order) => finishAction('Đã xóa đơn nháp', order.code)}
        />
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
    </Space>
  )
}
