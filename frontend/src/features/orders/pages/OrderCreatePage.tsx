import { Loader2, ReceiptText } from 'lucide-react'
import { useCallback, useMemo, useReducer, useRef, useState, type ReactNode } from 'react'
import { ApiError } from '../../../shared/api/ApiError'
import { getErrorMessage } from '../../../shared/api/errors'
import { env } from '../../../shared/config/env'
import {
  Alert, Badge, Button, Card, CardContent, Toast, ToastDescription, ToastProvider, ToastTitle, ToastViewport,
} from '../../../shared/ui'
import { getVietnamDateKey } from '../../../shared/utils/format'
import { useEffectiveRole } from '../../auth/useEffectiveRole'
import { ConfirmOrderDialog } from '../components/ConfirmOrderDialog'
import { CreditApprovalDialog } from '../components/CreditApprovalDialog'
import { CustomerSection } from '../components/CustomerSection'
import { DeliverySection } from '../components/DeliverySection'
import { DemoBanner } from '../components/DemoBanner'
import { OrderSuccess } from '../components/OrderSuccess'
import { OrderSummaryPanel } from '../components/OrderSummaryPanel'
import { ProductSection } from '../components/ProductSection'
import { initialDraft, orderDraftReducer } from '../hooks/orderDraftReducer'
import { useOrderReferenceData } from '../hooks/useOrderReferenceData'
import { validateOrder } from '../lib/calculator'
import { canApproveCreditOverride } from '../lib/orderPermissions'
import { getDefaultSituation } from '../lib/situations'
import { buildSubmitRequest } from '../lib/submitRequest'
import { orderService } from '../services/orderService'
import type { OrderConfig, Shipper, SubmittedOrder } from '../types'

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
        <p className="text-sm text-muted-foreground">Chọn khách, thêm hàng, chọn tình huống vỏ, thanh toán hoặc ghi nợ rồi hoàn thành đơn.</p>
      </div>
      <Badge variant="info">Đang lập đơn</Badge>
    </header>
  )

  if (state.status === 'loading') {
    return (
      <div className="space-y-4">
        {header}
        <Card>
          <CardContent className="flex items-center gap-3 p-6 text-sm text-muted-foreground" role="status">
            <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> Đang tải danh mục thanh toán và nhân viên giao hàng…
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
          {!env.useMock ? <p className="mt-1">Đang ở chế độ API thật (VITE_USE_MOCK=false) nhưng backend chưa có API đơn hàng. Đặt VITE_USE_MOCK=true để dùng dữ liệu demo.</p> : null}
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
      shippers={state.shippers}
      onRestart={() => setFlowKey((value) => value + 1)}
    />
  )
}

interface OrderWorkspaceProps {
  header: ReactNode
  config: OrderConfig
  shippers: readonly Shipper[]
  onRestart: () => void
}

function OrderWorkspace({ header, config, shippers, onRestart }: OrderWorkspaceProps) {
  const { role, isPreview: isPreviewRole, previewRole, setPreviewRole } = useEffectiveRole()
  const canApproveCredit = canApproveCreditOverride(role)

  const [draft, dispatch] = useReducer(orderDraftReducer, initialDraft)
  const [approvalOpen, setApprovalOpen] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [completed, setCompleted] = useState<SubmittedOrder | null>(null)
  const [toast, setToast] = useState<ToastMessage | null>(null)
  const keyCounter = useRef(0)
  const nextKey = () => `line-${(keyCounter.current += 1)}`

  const paymentMethodCode = draft.paymentMethodCode ?? config.paymentMethods[0]?.code ?? null
  const paymentMethodLabel = config.paymentMethods.find((method) => method.code === paymentMethodCode)?.label ?? null

  const validation = useMemo(
    () =>
      validateOrder({
        customer: draft.customer,
        lines: draft.lines,
        config,
        payment: draft.payment,
        dateKey: getVietnamDateKey(),
        deliveryMode: draft.deliveryMode,
        shipperId: draft.shipperId,
        paymentMethodCode,
        creditApproval: draft.creditApproval,
      }),
    [draft, config, paymentMethodCode],
  )

  const shipperName = shippers.find((shipper) => shipper.id === draft.shipperId)?.fullName ?? null
  const approverRole = validation.creditApproved && draft.creditApproval ? draft.creditApproval.approverRole : null

  const refreshSnapshots = useCallback(async (customerCode: string | undefined) => {
    try {
      const [products, customers] = await Promise.all([
        orderService.searchProducts(''),
        customerCode ? orderService.searchCustomers(customerCode) : Promise.resolve([]),
      ])
      dispatch({ type: 'REFRESH_SNAPSHOTS', products, customer: customers.find((c) => c.code === customerCode) ?? null })
    } catch {
      // Không làm hỏng luồng: nhân viên vẫn thấy lỗi gốc và có thể thử lại.
    }
  }, [])

  const handleSubmit = async () => {
    if (!draft.customer || !validation.canSubmit) return
    setSubmitting(true)
    setSubmitError(null)
    try {
      const request = buildSubmitRequest({
        draft,
        paymentMethodCode,
        preview: validation.preview,
        creditApproval: approverRole ? { approverRole, note: draft.creditApproval?.note ?? '' } : null,
      })
      const order = await orderService.submitOrder(request)
      setConfirmOpen(false)
      setCompleted(order)
      setToast({ id: Date.now(), tone: 'success', title: 'Đã hoàn thành đơn', description: `${order.orderCode} · hóa đơn ${order.invoiceNumber}` })
    } catch (error) {
      const message = getErrorMessage(error, 'Không thể hoàn thành đơn. Vui lòng thử lại.')
      setConfirmOpen(false)
      setSubmitError(message)
      setToast({ id: Date.now(), tone: 'error', title: 'Không hoàn thành được đơn', description: message })
      // Tồn hoặc công nợ có thể đã đổi trên máy chủ: nạp lại để nhân viên thấy số mới nhất.
      if (error instanceof ApiError && (error.code === 'INSUFFICIENT_STOCK' || error.code === 'CREDIT_LIMIT_EXCEEDED')) {
        void refreshSnapshots(draft.customer.code)
      }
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

  if (completed) {
    return (
      <ToastProvider swipeDirection="right">
        <div className="space-y-4">
          {header}
          {env.useMock ? <DemoBanner isPreviewRole={isPreviewRole} previewRole={previewRole} onPreviewRole={setPreviewRole} /> : null}
          <OrderSuccess order={completed} onNewOrder={onRestart} />
        </div>
        {toastNode}
      </ToastProvider>
    )
  }

  return (
    <ToastProvider swipeDirection="right">
      <div className="space-y-4">
        {header}
        {env.useMock ? (
          <DemoBanner
            isPreviewRole={isPreviewRole}
            previewRole={previewRole}
            onPreviewRole={(next) => {
              setPreviewRole(next)
              dispatch({ type: 'SET_CREDIT_APPROVAL', approval: null }) // đổi người dùng thì duyệt cũ không còn hợp lệ
            }}
          />
        ) : null}

        {submitError ? (
          <Alert variant="destructive" title="Đơn chưa được ghi nhận">
            <p>{submitError}</p>
            <Button type="button" size="sm" variant="outline" className="mt-2" onClick={() => setSubmitError(null)}>Đã hiểu</Button>
          </Alert>
        ) : null}

        <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_24rem]">
          <div className="min-w-0 space-y-4">
            <CustomerSection
              customer={draft.customer}
              onSelect={(customer) => dispatch({ type: 'SET_CUSTOMER', customer })}
              onClear={() => dispatch({ type: 'CLEAR_CUSTOMER' })}
            />
            <ProductSection
              customer={draft.customer}
              lines={draft.lines}
              preview={validation.preview}
              config={config}
              role={role}
              issues={validation.issues}
              warnings={validation.warnings}
              onAdd={(product) =>
                dispatch({
                  type: 'ADD_PRODUCT',
                  product,
                  key: nextKey(),
                  situation: draft.customer ? getDefaultSituation(draft.customer) : null,
                })
              }
              onQuantity={(key, quantity) => dispatch({ type: 'SET_QUANTITY', key, quantity })}
              onSituation={(key, situation) => dispatch({ type: 'SET_SITUATION', key, situation })}
              onCondition={(key, condition) => dispatch({ type: 'SET_CUSTOMER_CONTAINER', key, condition })}
              onConvert={(key, to) => dispatch({ type: 'CONVERT_UNACCEPTED_CONTAINER', key, to })}
              onNote={(key, note) => dispatch({ type: 'SET_NOTE', key, note })}
              onSplit={(key) => dispatch({ type: 'SPLIT_LINE', key, newKey: nextKey() })}
              onRemove={(key) => dispatch({ type: 'REMOVE_LINE', key })}
            />
            <DeliverySection
              customer={draft.customer}
              mode={draft.deliveryMode}
              shipperId={draft.shipperId}
              shippers={shippers}
              missingShipper={validation.issues.some((issue) => issue.code === 'MISSING_SHIPPER')}
              onMode={(mode) => dispatch({ type: 'SET_DELIVERY_MODE', mode })}
              onShipper={(shipperId) => dispatch({ type: 'SET_SHIPPER', shipperId })}
            />
          </div>

          <OrderSummaryPanel
            customer={draft.customer}
            config={config}
            validation={validation}
            payment={draft.payment}
            paymentMethodCode={paymentMethodCode}
            canApproveCredit={canApproveCredit}
            submitting={submitting}
            onPayment={(payment) => dispatch({ type: 'SET_PAYMENT', payment })}
            onPaymentMethod={(code) => dispatch({ type: 'SET_PAYMENT_METHOD', code })}
            onRequestApproval={() => setApprovalOpen(true)}
            onRevokeApproval={() => dispatch({ type: 'SET_CREDIT_APPROVAL', approval: null })}
            onSubmit={() => setConfirmOpen(true)}
          />
        </div>
      </div>

      {draft.customer && (role === 'ADMIN' || role === 'MANAGER') ? (
        <CreditApprovalDialog
          open={approvalOpen}
          customer={draft.customer}
          credit={validation.credit}
          approverRole={role}
          onOpenChange={setApprovalOpen}
          onConfirm={(note) => {
            dispatch({ type: 'SET_CREDIT_APPROVAL', approval: { approvedDebtAfter: validation.credit.debtAfter, approverRole: role, note } })
            setApprovalOpen(false)
          }}
        />
      ) : null}

      {draft.customer ? (
        <ConfirmOrderDialog
          open={confirmOpen}
          customer={draft.customer}
          lines={draft.lines}
          validation={validation}
          deliveryMode={draft.deliveryMode}
          shipperName={shipperName}
          paymentMethodLabel={validation.preview.paid > 0 ? paymentMethodLabel : null}
          approverRole={approverRole}
          submitting={submitting}
          onOpenChange={setConfirmOpen}
          onConfirm={() => void handleSubmit()}
        />
      ) : null}

      {toastNode}
    </ToastProvider>
  )
}
