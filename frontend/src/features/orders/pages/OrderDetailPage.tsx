import { Ban, CircleCheck, Printer, QrCode, RefreshCw, ShieldAlert, TriangleAlert } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { SubPageHeader } from '../../../shared/components/SubPageHeader'
import { ROUTE_PATHS } from '../../../shared/config/paths'
import { formatDateTime } from '../../../shared/utils/format'
import { Button, Card, StatusBadge, Toast, ToastDescription, ToastProvider, ToastTitle, ToastViewport } from '../../../shared/ui'
import { InvoiceDialog } from '../components/InvoiceDialog'
import { ConfirmOrderDialog } from '../components/ConfirmOrderDialog'
import { DeleteDraftDialog } from '../components/DeleteDraftDialog'
import { OrderLinesCard } from '../components/OrderLinesCard'
import { OrderPaymentCard } from '../components/OrderPaymentCard'
import { OrderShellCard } from '../components/OrderShellCard'
import { CustomerCard, InvoiceCard, StaffCard } from '../components/OrderSideCards'
import { OrderTimeline } from '../components/OrderTimeline'
import { VietQrPaymentDialog } from '../components/VietQrPaymentDialog'
import { PreviewViewerSwitch } from '../../auth/preview/PreviewViewerSwitch'
import { useCurrentViewer } from '../../auth/preview/useCurrentViewer'
import { useOrderDetail } from '../hooks/useOrderDetail'
import { orderPolicy } from '../permissions'
import type { OrderDetail } from '../types'

function CancellationBanner({ order }: { order: OrderDetail }) {
  const info = order.cancellation
  if (!info) return null
  return (
    <div role="status" className="rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm">
      <p className="font-semibold text-destructive">Đơn đã bị hủy</p>
      <p className="mt-1">{info.reason ? <>Lý do: {info.reason}</> : 'Không ghi lý do (đơn hủy khi còn ở trạng thái Mới).'}</p>
      <p className="mt-1 text-xs text-muted-foreground">
        {info.cancelledBy.fullName} · {formatDateTime(info.cancelledAt)} · hủy khi đơn còn mới
      </p>
    </div>
  )
}

/** WF-10 · Chi tiết đơn. */
export function OrderDetailPage() {
  const { orderId } = useParams()
  const navigate = useNavigate()
  const { user, viewer, isPreview, previewKey } = useCurrentViewer()
  const { state, reload, replaceOrder } = useOrderDetail(orderId, viewer)
  const [dialog, setDialog] = useState<'confirm' | 'delete' | 'invoice' | 'print' | 'qr' | null>(null)
  const [toast, setToast] = useState<{ title: string; description: string } | null>(null)

  const handleChanged = (order: OrderDetail, title: string, description: string) => {
    setDialog(null)
    replaceOrder(order)
    setToast({ title, description })
  }

  const showStandaloneBack = !viewer || state.phase !== 'ready'
  let content
  if (!viewer) {
    content = <Card className="p-8 text-center text-sm text-muted-foreground">Bạn cần đăng nhập để xem đơn hàng.</Card>
  } else if (state.phase === 'loading') {
    content = (
      <div role="status" aria-label="Đang tải chi tiết đơn" className="space-y-4">
        <div className="h-12 animate-pulse rounded-xl bg-muted" />
        <div className="grid gap-4 lg:grid-cols-3">
          <div className="h-72 animate-pulse rounded-xl bg-muted lg:col-span-2" />
          <div className="h-72 animate-pulse rounded-xl bg-muted" />
        </div>
      </div>
    )
  } else if (state.phase === 'error') {
    const forbidden = state.status === 403
    const notFound = state.status === 404
    const Icon = forbidden ? ShieldAlert : TriangleAlert
    content = (
      <Card role="alert" className="flex flex-col items-center gap-3 px-4 py-12 text-center">
        <span className="flex h-12 w-12 items-center justify-center rounded-full bg-destructive/10 text-destructive"><Icon className="h-5 w-5" aria-hidden="true" /></span>
        <p className="font-semibold">{forbidden ? 'Bạn không có quyền xem đơn này' : notFound ? 'Không tìm thấy đơn hàng' : 'Không tải được đơn hàng'}</p>
        <p className="max-w-md text-sm text-muted-foreground">{state.message}</p>
        {forbidden || notFound ? null : <Button variant="outline" onClick={reload}><RefreshCw className="h-4 w-4" aria-hidden="true" />Thử lại</Button>}
      </Card>
    )
  } else {
    const order = state.order
    const showPayments = orderPolicy.canViewPayments(user)
    const draft = order.status === 'NHAP' && orderPolicy.canCreate(user)
    content = (
      <>
        <SubPageHeader
          parentLabel="Đơn hàng"
          parentTo={ROUTE_PATHS.orders}
          title={order.code}
          titleClassName="font-mono"
          meta={
            <>
              <StatusBadge status={order.status} />
              {showPayments && order.status === 'HOAN_THANH' && order.paymentStatus && order.paymentStatus !== 'DA_THANH_TOAN' ? (
                <StatusBadge status={order.paymentStatus} />
              ) : null}
              <span className="text-xs text-muted-foreground">
                · {formatDateTime(order.createdAt)} · {order.seller.fullName}
              </span>
            </>
          }
          actions={
            draft ? (
              <>
                <Button size="sm" variant="accent" onClick={() => setDialog('qr')}><QrCode className="h-4 w-4" aria-hidden="true" />Thanh toán QR</Button>
                <Button size="sm" onClick={() => setDialog('confirm')}><CircleCheck className="h-4 w-4" aria-hidden="true" />Xác nhận</Button>
                <Button asChild size="sm" variant="outline"><Link to={`${ROUTE_PATHS.orders}?edit=${order.id}`}>Sửa</Link></Button>
                <Button size="sm" variant="outline" onClick={() => setDialog('print')}>In hóa đơn tạm tính</Button>
                <Button size="sm" variant="outline" className="border-destructive/40 text-destructive hover:bg-destructive/5" onClick={() => setDialog('delete')}><Ban className="h-4 w-4" aria-hidden="true" />Xóa</Button>
              </>
            ) : order.status === 'HOAN_THANH' ? (
              <>
                {order.debtAmount > 0 && orderPolicy.canCreate(user) ? (
                  <Button size="sm" variant="accent" onClick={() => setDialog('qr')}><QrCode className="h-4 w-4" aria-hidden="true" />Thu nợ qua QR</Button>
                ) : null}
                {orderPolicy.canViewInvoice(user) ? (
                  <Button size="sm" variant="outline" onClick={() => setDialog('print')}><Printer className="h-4 w-4" aria-hidden="true" />In hóa đơn bán hàng</Button>
                ) : null}
              </>
            ) : undefined
          }
        />

        <CancellationBanner order={order} />
        {order.supplementOf ? <p className="text-sm font-medium">Bổ sung cho #{order.supplementOf.invoiceNumber}</p> : null}

        <div className="grid gap-4 lg:grid-cols-3">
          <div className="space-y-4 lg:col-span-2">
            <OrderLinesCard order={order} />
            <OrderShellCard order={order} />
            {showPayments ? <OrderPaymentCard order={order} /> : null}
            <OrderTimeline events={order.events} />
          </div>
          <div className="space-y-4">
            <CustomerCard order={order} />
            <StaffCard order={order} />
            {orderPolicy.canViewInvoice(user) ? <InvoiceCard order={order} onViewInvoice={() => setDialog('invoice')} /> : null}
          </div>
        </div>

        {viewer && dialog === 'qr' ? (
          <VietQrPaymentDialog
            orderId={order.id}
            orderCode={order.code}
            fallbackAmount={draft ? order.totalAmount : order.debtAmount}
            open
            onOpenChange={(open) => { if (!open) setDialog(null) }}
            onAutoConfirmed={(message) => {
              setToast({ title: 'Đã nhận thanh toán VietQR', description: message })
              reload()
            }}
          />
        ) : null}
        {viewer && (draft || order.status === 'HOAN_THANH') && (dialog === 'invoice' || dialog === 'print') ? (
          <InvoiceDialog
            orderId={order.id}
            viewer={viewer}
            open
            autoPrint={dialog === 'print'}
            mode={order.status === 'HOAN_THANH' ? 'official' : 'provisional'}
            onOpenChange={(open) => { if (!open) setDialog(null) }}
          />
        ) : null}
        {viewer && draft && dialog === 'confirm' ? (
          <ConfirmOrderDialog orderId={order.id} viewer={viewer} onClose={() => setDialog(null)}
            onConfirmed={(updated, supplement, warnings) => {
              setDialog(null)
              const description = [
                `Đơn ${updated.code} đã hoàn thành, hóa đơn ${updated.invoiceNumber}.`,
                supplement ? `Phần thiếu: đơn ${supplement.code}.` : '',
                ...warnings,
              ].filter(Boolean).join(' ')
              navigate(ROUTE_PATHS.orders, { state: { toast: { title: 'Đã xác nhận đơn', description } } })
            }} />
        ) : null}
        {viewer && draft && dialog === 'delete' ? (
          <DeleteDraftDialog order={order} viewer={viewer} onClose={() => setDialog(null)}
            onDeleted={(updated) => {
              if (viewer.roles.includes('ADMIN')) handleChanged(updated, 'Đã xóa đơn nháp', `Đơn ${updated.code} chuyển sang Đã hủy.`)
              else navigate(ROUTE_PATHS.orders)
            }} />
        ) : null}
      </>
    )
  }

  return (
    <ToastProvider duration={5000}>
      <div className="space-y-3">
        {showStandaloneBack ? (
          <SubPageHeader parentLabel="Đơn hàng" parentTo={ROUTE_PATHS.orders} title="Chi tiết đơn hàng" />
        ) : null}
        {isPreview ? <PreviewViewerSwitch previewKey={previewKey} /> : null}
        {content}
      </div>
      <Toast open={toast !== null} onOpenChange={(open) => !open && setToast(null)}>
        <ToastTitle className="text-sm font-semibold">{toast?.title}</ToastTitle>
        <ToastDescription className="mt-1 text-sm text-muted-foreground">{toast?.description}</ToastDescription>
      </Toast>
      <ToastViewport />
    </ToastProvider>
  )
}
