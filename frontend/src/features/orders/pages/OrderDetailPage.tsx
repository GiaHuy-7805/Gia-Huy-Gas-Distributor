import { ArrowLeft, Ban, CircleCheck, RefreshCw, ShieldAlert, TriangleAlert } from 'lucide-react'
import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { DemoDataNotice } from '../../../shared/components/DemoDataNotice'
import { ROUTE_PATHS } from '../../../shared/config/paths'
import { formatDateTime } from '../../../shared/utils/format'
import { Button, Card, StatusBadge, Toast, ToastDescription, ToastProvider, ToastTitle, ToastViewport } from '../../../shared/ui'
import { InvoiceDialog } from '../components/InvoiceDialog'
import { CancelOrderDialog } from '../components/CancelOrderDialog'
import { CompleteOrderDialog } from '../components/CompleteOrderDialog'
import { OrderLinesCard } from '../components/OrderLinesCard'
import { OrderPaymentCard } from '../components/OrderPaymentCard'
import { OrderShellCard } from '../components/OrderShellCard'
import { CustomerCard, InvoiceCard, StaffCard } from '../components/OrderSideCards'
import { OrderTimeline } from '../components/OrderTimeline'
import { PreviewViewerSwitch } from '../../auth/preview/PreviewViewerSwitch'
import { useCurrentViewer } from '../../auth/preview/useCurrentViewer'
import { useOrderDetail } from '../hooks/useOrderDetail'
import { orderPolicy } from '../permissions'
import type { OrderDetail } from '../types'

const BackLink = () => (
  <Button asChild variant="ghost" size="sm" className="-ml-3">
    <Link to={ROUTE_PATHS.orders}><ArrowLeft className="h-4 w-4" aria-hidden="true" />Danh sách đơn</Link>
  </Button>
)

function CancellationBanner({ order }: { order: OrderDetail }) {
  const info = order.cancellation
  if (!info) return null
  return (
    <div role="status" className="rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm">
      <p className="font-semibold text-destructive">Đơn đã bị hủy</p>
      <p className="mt-1">{info.reason ? <>Lý do: {info.reason}</> : 'Không ghi lý do (đơn hủy khi còn ở trạng thái Mới).'}</p>
      <p className="mt-1 text-xs text-muted-foreground">
        {info.cancelledBy.fullName} · {formatDateTime(info.cancelledAt)} · hủy khi đơn {info.cancelledFrom === 'HOAN_THANH' ? 'đã hoàn thành' : 'còn mới'}
      </p>
    </div>
  )
}

/** WF-10 · Chi tiết đơn (UC-09, UC-12, UC-13, UC-19). */
export function OrderDetailPage() {
  const { orderId } = useParams()
  const { user, viewer, isPreview, previewKey } = useCurrentViewer()
  const { state, reload, replaceOrder } = useOrderDetail(orderId, viewer)
  const [dialog, setDialog] = useState<'complete' | 'cancel' | 'invoice' | null>(null)
  const [toast, setToast] = useState<{ title: string; description: string } | null>(null)

  const handleChanged = (order: OrderDetail, title: string, description: string) => {
    replaceOrder(order)
    setToast({ title, description })
  }

  let content
  if (!viewer) {
    content = <Card className="p-8 text-center text-sm text-muted-foreground">Bạn cần đăng nhập để xem đơn hàng.</Card>
  } else if (state.phase === 'loading') {
    content = (
      <div role="status" aria-label="Đang tải chi tiết đơn" className="space-y-4">
        <div className="h-24 animate-pulse rounded-xl bg-muted" />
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
    const canComplete = orderPolicy.canComplete(user, order.status)
    const canCancel = orderPolicy.canCancel(user, order.status)
    content = (
      <>
        <header className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="font-mono text-2xl font-bold tracking-tight">{order.code}</h1>
              <StatusBadge status={order.status} />
              {showPayments && order.paymentStatus ? <StatusBadge status={order.paymentStatus} /> : null}
            </div>
            <p className="text-sm text-muted-foreground">Tạo lúc {formatDateTime(order.createdAt)} bởi {order.seller.fullName}</p>
          </div>
          {canComplete || canCancel ? (
            <div className="flex flex-wrap gap-2">
              {canComplete ? <Button onClick={() => setDialog('complete')}><CircleCheck className="h-4 w-4" aria-hidden="true" />Hoàn thành đơn</Button> : null}
              {canCancel ? <Button variant="outline" className="border-destructive/40 text-destructive hover:bg-destructive/5" onClick={() => setDialog('cancel')}><Ban className="h-4 w-4" aria-hidden="true" />Hủy đơn</Button> : null}
            </div>
          ) : null}
        </header>

        <CancellationBanner order={order} />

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
            {orderPolicy.canViewInvoice(user) ? <InvoiceCard order={order} onViewProvisional={() => setDialog('invoice')} /> : null}
          </div>
        </div>

        {viewer && order.status === 'NHAP' ? (
          <InvoiceDialog orderId={order.id} viewer={viewer} open={dialog === 'invoice'} autoPrint={false} onOpenChange={(open) => setDialog(open ? 'invoice' : null)} />
        ) : null}
        {viewer && canComplete ? (
          <CompleteOrderDialog order={order} viewer={viewer} open={dialog === 'complete'} onOpenChange={(open) => setDialog(open ? 'complete' : null)}
            onCompleted={(updated) => handleChanged(updated, 'Đã hoàn thành đơn', `Đơn ${updated.code} đã hoàn thành${updated.invoice ? `, hóa đơn ${updated.invoice.number}` : ''}.`)} />
        ) : null}
        {viewer && canCancel ? (
          <CancelOrderDialog order={order} viewer={viewer} open={dialog === 'cancel'} onOpenChange={(open) => setDialog(open ? 'cancel' : null)}
            onCancelled={(updated) => handleChanged(updated, 'Đã hủy đơn', `Đơn ${updated.code} đã chuyển sang Đã hủy.`)} />
        ) : null}
      </>
    )
  }

  return (
    <ToastProvider duration={5000}>
      <div className="space-y-4">
        <BackLink />
        <DemoDataNotice>Chi tiết đơn là dữ liệu mẫu; hoàn thành/hủy chỉ thay đổi trong phiên này và mất khi tải lại trang.</DemoDataNotice>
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
