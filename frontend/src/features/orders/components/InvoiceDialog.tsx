import { Printer } from 'lucide-react'
import { useEffect, useState } from 'react'
import { getErrorMessage } from '../../../shared/api/errors'
import { Button, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '../../../shared/ui'
import { InvoicePrintPortal, InvoiceSheet } from '../../invoices/components/InvoiceSheet'
import { invoiceService } from '../../invoices/services/invoiceService'
import { printSettingsService } from '../../invoices/services/printSettingsService'
import { DEFAULT_PAPER_SIZE, type PaperSize, type ProvisionalInvoice } from '../../invoices/types'
import type { OrderViewer } from '../types'

interface InvoiceDialogProps {
  orderId: string
  viewer: OrderViewer
  open: boolean
  /** Mở hộp thoại in của trình duyệt ngay khi hóa đơn hiện ra. */
  autoPrint: boolean
  onOpenChange: (open: boolean) => void
}

/** Xem và in hóa đơn TẠM TÍNH của đơn nháp. Hóa đơn chính thức chỉ có sau khi đơn hoàn thành (trang Hóa đơn). */
export function InvoiceDialog({ orderId, viewer, open, autoPrint, onOpenChange }: InvoiceDialogProps) {
  const [invoice, setInvoice] = useState<ProvisionalInvoice | null>(null)
  const [paper, setPaper] = useState<PaperSize>(DEFAULT_PAPER_SIZE)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    let cancelled = false
    setError(null)
    Promise.all([invoiceService.getProvisionalForOrder(orderId, viewer), printSettingsService.get().catch(() => null)])
      .then(([loaded, settings]) => {
        if (cancelled) return
        setInvoice(loaded)
        if (settings) setPaper(settings.paperSize)
      })
      .catch((caught: unknown) => { if (!cancelled) setError(getErrorMessage(caught, 'Không tải được hóa đơn tạm tính.')) })
    return () => { cancelled = true }
  }, [open, orderId, viewer])

  useEffect(() => {
    if (!open || !autoPrint || !invoice) return
    const timer = window.setTimeout(() => window.print(), 250)
    return () => window.clearTimeout(timer)
  }, [open, autoPrint, invoice])

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] max-w-3xl overflow-y-auto">
        <DialogHeader className="no-print">
          <DialogTitle>Hóa đơn tạm tính · {invoice?.order.code ?? ''}</DialogTitle>
          <DialogDescription>Bản tạm tính, chưa phải hóa đơn chính thức. Số hóa đơn được cấp khi đơn hoàn thành.</DialogDescription>
        </DialogHeader>
        {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
        {!invoice && !error ? <p role="status" className="text-sm text-muted-foreground">Đang tải hóa đơn…</p> : null}
        {invoice ? (
          <div className="overflow-x-auto rounded-xl bg-muted/60 p-3" data-testid="provisional-invoice">
            <InvoiceSheet invoice={invoice} paper={paper} />
          </div>
        ) : null}
        {invoice ? <InvoicePrintPortal invoice={invoice} paper={paper} /> : null}
        <DialogFooter className="no-print">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Đóng</Button>
          <Button type="button" disabled={!invoice} onClick={() => window.print()}>
            <Printer className="h-4 w-4" aria-hidden="true" /> In hóa đơn tạm tính
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
