import { Printer } from 'lucide-react'
import { useEffect, useState } from 'react'
import { getErrorMessage } from '../../../shared/api/errors'
import { formatDateTime } from '../../../shared/utils/format'
import { Button, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '../../../shared/ui'
import { InvoicePrintPortal, InvoiceSheet } from '../../invoices/components/InvoiceSheet'
import { invoiceService } from '../../invoices/services/invoiceService'
import { printSettingsService } from '../../invoices/services/printSettingsService'
import { DEFAULT_PAPER_SIZE, type InvoiceDocument, type PaperSize } from '../../invoices/types'
import { getCachedVietQrSettings, vietQrService, type VietQrSettings } from '../services/vietQrService'
import type { OrderViewer } from '../types'

interface InvoiceDialogProps {
  orderId: string
  viewer: OrderViewer
  open: boolean
  /** Mở hộp thoại in của trình duyệt ngay khi hóa đơn hiện ra. */
  autoPrint: boolean
  /** `provisional`: Hóa đơn tạm tính (đơn nháp). `official`: Hóa đơn bán hàng chính thức (đơn đã hoàn thành). */
  mode?: 'provisional' | 'official'
  onOpenChange: (open: boolean) => void
}

/** Xem và in hóa đơn: tự phân biệt Hóa đơn tạm tính (đơn nháp) và Hóa đơn bán hàng chính thức (đơn hoàn thành). */
export function InvoiceDialog({ orderId, viewer, open, autoPrint, mode = 'provisional', onOpenChange }: InvoiceDialogProps) {
  const [invoice, setInvoice] = useState<InvoiceDocument | null>(null)
  const [paper, setPaper] = useState<PaperSize>(DEFAULT_PAPER_SIZE)
  const [vietQrAccount, setVietQrAccount] = useState<VietQrSettings>(() => getCachedVietQrSettings())
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    let cancelled = false
    setInvoice(null)
    setError(null)
    const loader = mode === 'official'
      ? invoiceService.get(orderId, viewer)
      : invoiceService.getProvisionalForOrder(orderId, viewer)
    Promise.all([
      loader,
      printSettingsService.get().catch(() => null),
      vietQrService.getSettings().catch(() => null),
    ])
      .then(([loaded, settings, qrSettings]) => {
        if (cancelled) return
        setInvoice(loaded)
        if (settings) setPaper(settings.paperSize)
        if (qrSettings) setVietQrAccount(qrSettings)
      })
      .catch((caught: unknown) => {
        if (!cancelled) {
          setError(getErrorMessage(caught, mode === 'official' ? 'Không tải được hóa đơn bán hàng.' : 'Không tải được hóa đơn tạm tính.'))
        }
      })
    return () => { cancelled = true }
  }, [open, orderId, viewer, mode])

  useEffect(() => {
    if (!open || !autoPrint || !invoice) return
    const timer = window.setTimeout(() => window.print(), 250)
    return () => window.clearTimeout(timer)
  }, [open, autoPrint, invoice])

  const isOfficial = invoice ? invoice.kind === 'CHINH_THUC' : mode === 'official'

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] max-w-3xl overflow-y-auto">
        <DialogHeader className="no-print">
          <DialogTitle>
            {isOfficial ? 'Hóa đơn bán hàng' : 'Hóa đơn tạm tính'}{invoice?.order.code ? ` · ${invoice.order.code}` : ''}
          </DialogTitle>
          <DialogDescription>
            {isOfficial
              ? (invoice && invoice.kind === 'CHINH_THUC'
                ? `Hóa đơn bán hàng chính thức số ${invoice.number} · Phát hành ${formatDateTime(invoice.issuedAt)}.`
                : 'Hóa đơn bán hàng chính thức đã phát hành sau khi đơn hoàn thành.')
              : 'Bản tạm tính, chưa phải hóa đơn chính thức. Số hóa đơn được cấp khi đơn hoàn thành.'}
          </DialogDescription>
        </DialogHeader>
        {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
        {!invoice && !error ? <p role="status" className="text-sm text-muted-foreground">Đang tải hóa đơn…</p> : null}
        {invoice ? (
          <div className="overflow-x-auto rounded-xl bg-muted/60 p-3" data-testid={isOfficial ? 'official-invoice' : 'provisional-invoice'}>
            <InvoiceSheet invoice={invoice} paper={paper} vietQrAccount={vietQrAccount} />
          </div>
        ) : null}
        {invoice ? <InvoicePrintPortal invoice={invoice} paper={paper} vietQrAccount={vietQrAccount} /> : null}
        <DialogFooter className="no-print">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Đóng</Button>
          <Button type="button" disabled={!invoice} onClick={() => window.print()}>
            <Printer className="h-4 w-4" aria-hidden="true" /> {isOfficial ? 'In hóa đơn bán hàng' : 'In hóa đơn tạm tính'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
