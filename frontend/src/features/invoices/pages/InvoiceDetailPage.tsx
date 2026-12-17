import { ArrowLeft, Info, Printer, ShieldAlert, TriangleAlert } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { DemoDataNotice } from '../../../shared/components/DemoDataNotice'
import { ErrorState } from '../../../shared/components/QueryStates'
import { orderDetailPath, ROUTE_PATHS } from '../../../shared/config/paths'
import { useAsyncData } from '../../../shared/hooks/useAsyncData'
import { formatDateTime } from '../../../shared/utils/format'
import { Button, Card, Label, Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../../shared/ui'
import { PreviewViewerSwitch } from '../../auth/preview/PreviewViewerSwitch'
import { useCurrentViewer } from '../../auth/preview/useCurrentViewer'
import { InvoicePrintPortal, InvoiceSheet } from '../components/InvoiceSheet'
import { invoicePolicy } from '../permissions'
import { invoiceService } from '../services/invoiceService'
import { printSettingsService } from '../services/printSettingsService'
import { DEFAULT_PAPER_SIZE, PAPER_SIZE_LABELS, PAPER_SIZES, type PaperSize } from '../types'

/** WF-13 · Xem trước và in hóa đơn (UC-13, BR-19, BR-20, BR-21). Chỉ đọc: không có thao tác sửa. */
export function InvoiceDetailPage() {
  const { invoiceId } = useParams()
  const { user, viewer, isPreview, previewKey } = useCurrentViewer()
  const viewerKey = `${viewer?.id}|${viewer?.roles.join(',')}`

  const invoice = useAsyncData(
    () => (viewer && invoiceId ? invoiceService.get(invoiceId, viewer) : Promise.reject(new Error('Thiếu thông tin hóa đơn.'))),
    `${invoiceId}|${viewerKey}`, { enabled: viewer !== null && invoiceId !== undefined, errorMessage: 'Không tải được hóa đơn.' },
  )
  // Khổ in lấy từ Cài đặt; chưa có API Cài đặt thì dùng khổ mặc định và báo rõ.
  const settings = useAsyncData(() => printSettingsService.get(), 'print-settings', { errorMessage: 'Chưa tải được cấu hình khổ in.' })
  const [paperOverride, setPaperOverride] = useState<PaperSize | null>(null)

  const configured = settings.state.phase === 'ready' ? settings.state.data.paperSize : null
  const paper = paperOverride ?? configured ?? DEFAULT_PAPER_SIZE
  const number = invoice.state.phase === 'ready' ? invoice.state.data.number : null

  // Tên tệp mặc định khi "Lưu dưới dạng PDF" lấy theo tiêu đề trang.
  useEffect(() => {
    if (!number) return
    const previous = document.title
    document.title = `Hoa-don-${number}`
    return () => {
      document.title = previous
    }
  }, [number])

  const state = invoice.state
  return (
    <div className="space-y-4">
      <Button asChild variant="ghost" size="sm" className="-ml-3"><Link to={ROUTE_PATHS.invoices}><ArrowLeft className="h-4 w-4" aria-hidden="true" />Danh sách hóa đơn</Link></Button>
      <DemoDataNotice>Hóa đơn này là dữ liệu mẫu, thông tin cửa hàng là giá trị demo.</DemoDataNotice>
      {isPreview ? <PreviewViewerSwitch previewKey={previewKey} /> : null}

      {!viewer ? <Card className="p-8 text-center text-sm text-muted-foreground">Bạn cần đăng nhập để xem hóa đơn.</Card> : null}
      {viewer && state.phase === 'loading' ? <div role="status" aria-label="Đang tải hóa đơn" className="mx-auto h-96 max-w-3xl animate-pulse rounded-xl bg-muted" /> : null}
      {viewer && state.phase === 'error' ? (
        <Card>
          {state.status === 403 ? (
            <div role="alert" className="flex flex-col items-center gap-3 px-4 py-12 text-center">
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-destructive/10 text-destructive"><ShieldAlert className="h-5 w-5" aria-hidden="true" /></span>
              <p className="font-semibold">Bạn không có quyền xem hóa đơn này</p>
              <p className="max-w-md text-sm text-muted-foreground">{state.message}</p>
            </div>
          ) : (
            <ErrorState title="Không tải được hóa đơn" message={state.message} onRetry={invoice.reload} />
          )}
        </Card>
      ) : null}

      {viewer && state.phase === 'ready' ? (
        <>
          <header className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
            <div>
              <h1 className="font-mono text-2xl font-bold tracking-tight">{state.data.number}</h1>
              <p className="text-sm text-muted-foreground">Phát hành {formatDateTime(state.data.issuedAt)} · đơn <Link to={orderDetailPath(state.data.order.id)} className="font-mono text-primary hover:underline">{state.data.order.code}</Link></p>
            </div>
            {invoicePolicy.canPrint(user) ? (
              <div className="flex flex-wrap items-end gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="invoice-paper">Khổ giấy</Label>
                  <Select value={paper} onValueChange={(value) => setPaperOverride(value as PaperSize)}>
                    <SelectTrigger id="invoice-paper" className="w-56"><SelectValue /></SelectTrigger>
                    <SelectContent>{PAPER_SIZES.map((size) => <SelectItem key={size} value={size}>{PAPER_SIZE_LABELS[size]}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                <Button onClick={() => window.print()}><Printer className="h-4 w-4" aria-hidden="true" />In hóa đơn</Button>
              </div>
            ) : null}
          </header>

          {state.data.orderCancelledAt ? (
            <div role="status" className="flex gap-2 rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm">
              <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-destructive" aria-hidden="true" />
              <p>Đơn gốc đã bị hủy ngày {formatDateTime(state.data.orderCancelledAt)}. Hóa đơn vẫn được giữ nguyên (không sửa, không xóa) và hiển thị dấu “ĐƠN ĐÃ HỦY” khi xem và in.</p>
            </div>
          ) : null}

          <div className="flex gap-2 rounded-lg border bg-muted/50 px-4 py-3 text-sm text-muted-foreground">
            <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <div className="space-y-1">
              <p>Hóa đơn đã phát hành không sửa được. Nếu có sai sót, hủy đơn rồi lập đơn mới (xem <Link to={orderDetailPath(state.data.order.id)} className="font-medium text-primary hover:underline">đơn {state.data.order.code}</Link>; chỉ chủ cửa hàng và quản lý được hủy).</p>
              {invoicePolicy.canPrint(user) ? (
                <p>
                  Khổ giấy: {configured && paperOverride === null ? `theo Cài đặt (${PAPER_SIZE_LABELS[paper]}).` : settings.state.phase === 'error' && paperOverride === null ? `chưa tải được Cài đặt nên dùng mặc định ${PAPER_SIZE_LABELS[paper]}.` : `${PAPER_SIZE_LABELS[paper]} (chọn riêng cho lần in này, không lưu).`}{' '}
                  Hệ thống chưa xuất file PDF từ máy chủ: để lưu PDF, bấm “In hóa đơn” rồi chọn “Lưu dưới dạng PDF” trong hộp thoại in của trình duyệt.
                </p>
              ) : (
                <p>Tài khoản của bạn chỉ có quyền xem hóa đơn, không có quyền in.</p>
              )}
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl bg-muted/60 p-3 sm:p-6" data-testid="invoice-preview">
            <InvoiceSheet invoice={state.data} paper={paper} />
          </div>
          {invoicePolicy.canPrint(user) ? <InvoicePrintPortal invoice={state.data} paper={paper} /> : null}
        </>
      ) : null}
    </div>
  )
}

