import { Loader2, ReceiptText } from 'lucide-react'
import { useCallback, useMemo, useReducer, useRef, useState, type ReactNode } from 'react'
import { ApiError } from '../../../shared/api/ApiError'
import { getErrorMessage } from '../../../shared/api/errors'
import { DemoDataNotice } from '../../../shared/components/DemoDataNotice'
import {
  Alert, Badge, Button, Card, CardContent, Toast, ToastDescription, ToastProvider, ToastTitle, ToastViewport,
} from '../../../shared/ui'
import { getVietnamDateKey } from '../../../shared/utils/format'
import { useCurrentViewer } from '../../auth/preview/useCurrentViewer'
import { CustomerSection } from '../components/CustomerSection'
import { DeliverySection } from '../components/DeliverySection'
import { OrderSuccess } from '../components/OrderSuccess'
import { OrderSummaryPanel } from '../components/OrderSummaryPanel'
import { ProductSection } from '../components/ProductSection'
import { initialDraft, orderDraftReducer } from '../hooks/orderDraftReducer'
import { useOrderReferenceData } from '../hooks/useOrderReferenceData'
import { validateOrder } from '../lib/calculator'
import { buildCreateRequest } from '../lib/submitRequest'
import { orderPolicy } from '../permissions'
import { orderService } from '../services/orderService'
import type { OrderConfig, OrderDetail } from '../types'

interface ToastMessage {
  id: number
  tone: 'success' | 'error'
  title: string
  description: string
}

/** WF-09 · Tạo đơn / bán gas (UC-09…UC-13). Route: /orders/new. */
export function OrderCreatePage() {
  const { state, reload } = useOrderReferenceData()
  const [flowKey, setFlowKey] = useState(0)

  const header = (
    <header className="flex flex-wrap items-start gap-3">
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
        <ReceiptText className="h-6 w-6" aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1">
        <h1 className="text-2xl font-extrabold tracking-tight">Tạo đơn mới</h1>
        <p className="text-sm text-muted-foreground">Chọn khách, thêm hàng, chọn tại quầy hoặc giao tận nơi rồi lưu đơn nháp. Vỏ và tiền do quản lý xác nhận sau ở Danh sách đơn.</p>
      </div>
      <Badge variant="info">Đơn nháp</Badge>
    </header>
  )

  if (state.status === 'loading') {
    return (
      <div className="space-y-4">
        {header}
        <Card>
          <CardContent className="flex items-center gap-3 p-6 text-sm text-muted-foreground" role="status">
            <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> Đang tải bảng giá vỏ…
          </CardContent>
        </Card>
      </div>
    )
  }

  if (state.status === 'error') {
    return (
      <div className="space-y-4">
        {header}
        <Alert variant="destructive" title="Chưa thể lập đơn">
          <p>{state.message}</p>
          <p className="mt-1">Nếu đang ở chế độ API thật (VITE_USE_MOCK=false) thì backend chưa có API đơn hàng. Đặt VITE_USE_MOCK=true để dùng dữ liệu demo.</p>
          <Button type="button" size="sm" variant="outline" className="mt-3" onClick={reload}>Thử lại</Button>
        </Alert>
      </div>
    )
  }

  return (
    <OrderWorkspace
      key={flowKey}
      header={header}
      config={state.config}
      onRestart={() => setFlowKey((value) => value + 1)}
    />
  )
}

interface OrderWorkspaceProps {
  header: ReactNode
  config: OrderConfig
  onRestart: () => void
}

function OrderWorkspace({ header, config, onRestart }: OrderWorkspaceProps) {
  const { user, viewer } = useCurrentViewer()
  const [draft, dispatch] = useReducer(orderDraftReducer, initialDraft)
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [created, setCreated] = useState<OrderDetail | null>(null)
  const [toast, setToast] = useState<ToastMessage | null>(null)
  const keyCounter = useRef(0)
  const nextKey = () => `line-${(keyCounter.current += 1)}`

  const validation = useMemo(
    () => validateOrder({ customer: draft.customer, lines: draft.lines, config, dateKey: getVietnamDateKey() }),
    [draft, config],
  )

  const refreshSnapshots = useCallback(async (customerCode: string | undefined) => {
    try {
      const [products, customers] = await Promise.all([
        orderService.searchProducts(''),
        customerCode ? orderService.searchCustomers(customerCode) : Promise.resolve([]),
      ])
      dispatch({ type: 'REFRESH_SNAPSHOTS', products, customer: customers.find((c) => c.code === customerCode) ?? null })
    } catch {
      // Không làm hỏng luồng: người lập đơn vẫn thấy lỗi gốc và có thể thử lại.
    }
  }, [])

  const handleSubmit = async () => {
    if (!draft.customer || !validation.canSubmit || !viewer || submitting) return
    setSubmitting(true)
    setSubmitError(null)
    try {
      const order = await orderService.createDraftOrder(buildCreateRequest(draft), viewer)
      setCreated(order)
      setToast({ id: Date.now(), tone: 'success', title: 'Đã tạo đơn nháp', description: `${order.code} · hóa đơn tạm tính` })
    } catch (error) {
      const message = getErrorMessage(error, 'Không thể tạo đơn. Vui lòng thử lại.')
      setSubmitError(message)
      setToast({ id: Date.now(), tone: 'error', title: 'Không tạo được đơn', description: message })
      if (error instanceof ApiError && error.code === 'INSUFFICIENT_STOCK') void refreshSnapshots(draft.customer.code)
    } finally {
      setSubmitting(false)
    }
  }

  const toastNode = (
    <>
      {toast ? (
        <Toast key={toast.id} open onOpenChange={(open) => { if (!open) setToast(null) }} duration={toast.tone === 'error' ? 6000 : 3500}>
          <ToastTitle className={toast.tone === 'error' ? 'text-sm font-semibold text-destructive' : 'text-sm font-semibold text-success'}>{toast.title}</ToastTitle>
          <ToastDescription className="mt-1 text-xs text-muted-foreground">{toast.description}</ToastDescription>
        </Toast>
      ) : null}
      <ToastViewport />
    </>
  )

  if (!viewer || !orderPolicy.canCreate(user)) {
    return (
      <div className="space-y-4">
        {header}
        <Alert variant="warning" title="Không có quyền tạo đơn">Chỉ chủ cửa hàng và quản lý được tạo đơn. Hãy đăng nhập bằng tài khoản phù hợp.</Alert>
      </div>
    )
  }

  if (created) {
    return (
      <ToastProvider swipeDirection="right">
        <div className="space-y-4">
          {header}
          <OrderSuccess order={created} viewer={viewer} onNewOrder={onRestart} />
        </div>
        {toastNode}
      </ToastProvider>
    )
  }

  return (
    <ToastProvider swipeDirection="right">
      <div className="space-y-4">
        {header}
        <DemoDataNotice>Khách, tồn kho, giá và bảng giá vỏ là dữ liệu mẫu, không phải số liệu thực. Dữ liệu mất khi tải lại trang.</DemoDataNotice>
        {submitError ? (
          <Alert variant="destructive" title="Đơn chưa được ghi nhận">
            <p>{submitError}</p>
            <Button type="button" size="sm" variant="outline" className="mt-2" onClick={() => setSubmitError(null)}>Đã hiểu</Button>
          </Alert>
        ) : null}
        <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_24rem]">
          <div className="min-w-0 space-y-4">
            <CustomerSection customer={draft.customer} onSelect={(customer) => dispatch({ type: 'SET_CUSTOMER', customer })} onClear={() => dispatch({ type: 'CLEAR_CUSTOMER' })} />
            <ProductSection
              customer={draft.customer}
              lines={draft.lines}
              preview={validation.preview}
              issues={validation.issues}
              onAdd={(product) => dispatch({ type: 'ADD_PRODUCT', product, key: nextKey() })}
              onQuantity={(key, quantity) => dispatch({ type: 'SET_QUANTITY', key, quantity })}
              onRemove={(key) => dispatch({ type: 'REMOVE_LINE', key })}
            />
            <DeliverySection
              customer={draft.customer}
              mode={draft.deliveryMode}
              note={draft.note}
              onMode={(mode) => dispatch({ type: 'SET_DELIVERY_MODE', mode })}
              onNote={(note) => dispatch({ type: 'SET_NOTE', note })}
            />
          </div>
          <OrderSummaryPanel validation={validation} submitting={submitting} onSubmit={() => void handleSubmit()} />
        </div>
      </div>
      {toastNode}
    </ToastProvider>
  )
}
