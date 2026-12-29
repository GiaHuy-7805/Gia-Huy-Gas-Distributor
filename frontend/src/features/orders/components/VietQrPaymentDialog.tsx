import { Check, CheckCircle2, Copy, Loader2, QrCode, RefreshCw, Sparkles } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { getErrorMessage } from '../../../shared/api/errors'
import {
  Alert,
  Badge,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../../../shared/ui'
import { formatVnd } from '../../../shared/utils/format'
import { useOptionalNotifications } from '../../notifications/NotificationsProvider'
import {
  buildDynamicVietQrUrl,
  DEFAULT_VIETQR_ACCOUNT,
  vietQrService,
  type OrderVietQr,
  type VietQrWebhookResult,
} from '../services/vietQrService'

interface VietQrPaymentDialogProps {
  orderId: string
  orderCode: string
  fallbackAmount: number
  open: boolean
  onOpenChange: (open: boolean) => void
  onAutoConfirmed: (message: string) => void
}

/**
 * Hộp thoại Thanh toán VietQR động:
 * - Mã QR gắn sẵn đúng số tiền cần thanh toán & nội dung `GH <Mã đơn>`.
 * - Tự động lắng nghe (poll mỗi 3 giây) giao dịch từ Webhook ngân hàng → tự xác nhận đơn không cần bấm tay.
 * - Có nút giả lập chuyển khoản (Demo) gọi thẳng vào API Webhook thật của Backend.
 */
export function VietQrPaymentDialog({
  orderId,
  orderCode,
  fallbackAmount,
  open,
  onOpenChange,
  onAutoConfirmed,
}: VietQrPaymentDialogProps) {
  const notifications = useOptionalNotifications()
  const [qr, setQr] = useState<OrderVietQr | null>(null)
  const [loading, setLoading] = useState(false)
  const [simulating, setSimulating] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<VietQrWebhookResult | null>(null)
  const [copiedKey, setCopiedKey] = useState<string | null>(null)
  const notifiedConfirmedRef = useRef(false)
  const hideDemoControls = import.meta.env.VITE_HIDE_VIETQR_DEMO === 'true'

  const fetchQr = useCallback(async (silent = false) => {
    if (!silent) setLoading(true)
    try {
      const data = await vietQrService.getOrderQr(orderId)
      setQr(data)
      setError(null)
      if (data.orderStatus === 'COMPLETED' && data.amountToPay === 0 && data.latestTransaction?.status === 'CONFIRMED') {
        const message = `Đã nhận ${formatVnd(data.latestTransaction.transferAmount)} qua VietQR — Hệ thống đã tự động xác nhận hoàn thành đơn ${data.orderCode}.`
        setResult({
          status: 'CONFIRMED',
          orderCode: data.orderCode,
          transferAmount: data.latestTransaction.transferAmount,
          referenceCode: data.latestTransaction.referenceCode,
          message,
        })
        if (!notifiedConfirmedRef.current) {
          notifiedConfirmedRef.current = true
          void notifications?.reload()
          onAutoConfirmed(message)
        }
      }
    } catch (err) {
      if (!silent) setError(getErrorMessage(err, 'Không tải được mã VietQR.'))
    } finally {
      if (!silent) setLoading(false)
    }
  }, [orderId, notifications, onAutoConfirmed])

  const handleDialogOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) {
      setResult(null)
      setError(null)
      notifiedConfirmedRef.current = false
    }
    onOpenChange(nextOpen)
  }

  useEffect(() => {
    if (!open) return
    let cancelled = false
    ;(async () => {
      try {
        const data = await vietQrService.getOrderQr(orderId)
        if (cancelled) return
        setQr(data)
        setError(null)
        if (data.orderStatus === 'COMPLETED' && data.amountToPay === 0 && data.latestTransaction?.status === 'CONFIRMED') {
          setResult({
            status: 'CONFIRMED',
            orderCode: data.orderCode,
            transferAmount: data.latestTransaction.transferAmount,
            referenceCode: data.latestTransaction.referenceCode,
            message: `Đã nhận ${formatVnd(data.latestTransaction.transferAmount)} qua VietQR — Hệ thống đã tự động xác nhận hoàn thành đơn ${data.orderCode}.`,
          })
        }
      } catch (err) {
        if (!cancelled) setError(getErrorMessage(err, 'Không tải được mã VietQR.'))
      }
    })()
    return () => {
      cancelled = true
    }
  }, [open, orderId])

  // Tự động kiểm tra tiền về mỗi 3 giây khi đang mở QR & chưa thanh toán xong
  useEffect(() => {
    if (!open || result?.status === 'CONFIRMED') return
    const timer = window.setInterval(() => {
      void fetchQr(true)
    }, 3000)
    return () => window.clearInterval(timer)
  }, [open, result?.status, fetchQr])

  async function copyText(key: string, value: string) {
    try {
      await navigator.clipboard.writeText(value)
      setCopiedKey(key)
      window.setTimeout(() => setCopiedKey(null), 1600)
    } catch {
      // Clipboard bị chặn
    }
  }

  async function handleSimulate(customAmount?: number) {
    setSimulating(true)
    setError(null)
    try {
      const res = await vietQrService.simulatePayment(orderId, customAmount)
      setResult(res)
      void notifications?.reload()
      if (res.status === 'CONFIRMED' || res.status === 'ALREADY_PAID') {
        notifiedConfirmedRef.current = true
        await fetchQr(true)
        onAutoConfirmed(res.message)
      }
    } catch (err) {
      setError(getErrorMessage(err, 'Không mô phỏng được giao dịch chuyển khoản.'))
    } finally {
      setSimulating(false)
    }
  }

  const amountToPay = qr?.amountToPay ?? fallbackAmount
  const accountNumber = qr?.accountNumber ?? DEFAULT_VIETQR_ACCOUNT.accountNumber
  const accountName = qr?.accountName ?? DEFAULT_VIETQR_ACCOUNT.accountName
  const bankName = qr?.bankName ?? DEFAULT_VIETQR_ACCOUNT.bankName
  const transferContent = qr?.transferContent ?? `GH ${orderCode}`
  const qrUrl = qr?.qrImageUrl ?? buildDynamicVietQrUrl(amountToPay, orderCode)
  const confirmed = result?.status === 'CONFIRMED' || (qr?.orderStatus === 'COMPLETED' && amountToPay === 0)

  return (
    <Dialog open={open} onOpenChange={handleDialogOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <QrCode className="h-5 w-5 text-primary" aria-hidden="true" />
            Thanh toán VietQR · {orderCode}
          </DialogTitle>
          <DialogDescription>
            Khách mở app ngân hàng quét mã — số tiền và nội dung chuyển khoản được điền sẵn tự động.
          </DialogDescription>
        </DialogHeader>

        {error ? <Alert variant="destructive" title="Lỗi VietQR">{error}</Alert> : null}

        {confirmed ? (
          <div className="flex flex-col items-center gap-3 rounded-2xl border border-success/30 bg-success-soft/60 px-4 py-6 text-center">
            <span className="flex h-14 w-14 items-center justify-center rounded-full bg-success text-success-foreground shadow-sm">
              <CheckCircle2 className="h-8 w-8" aria-hidden="true" />
            </span>
            <p className="text-base font-extrabold text-success">Đã nhận chuyển khoản thành công!</p>
            <p className="text-sm text-foreground">{result?.message ?? `Đơn ${orderCode} đã được tự động xác nhận hoàn thành.`}</p>
            {result?.referenceCode ? (
              <Badge variant="outline" className="font-mono text-xs">Mã GD: {result.referenceCode}</Badge>
            ) : null}
          </div>
        ) : (
          <div className="space-y-4">
            {result?.status === 'UNDERPAID' ? (
              <Alert variant="warning" title="Chuyển khoản chưa đủ tiền">{result.message}</Alert>
            ) : null}

            <div className="flex flex-col items-center rounded-2xl border border-border/80 bg-white p-4 shadow-xs">
              {loading && !qr ? (
                <div className="flex h-56 w-56 items-center justify-center text-muted-foreground">
                  <Loader2 className="h-7 w-7 animate-spin" aria-hidden="true" />
                </div>
              ) : (
                <img
                  src={qrUrl}
                  alt={`Mã VietQR thanh toán đơn ${orderCode}`}
                  className="h-60 w-60 rounded-xl object-contain"
                />
              )}
              <div className="mt-2 inline-flex items-center gap-2 rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                Đang chờ nhận chuyển khoản tự động…
              </div>
            </div>

            <div className="space-y-2 rounded-xl border border-border/80 bg-muted/35 p-3 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">Ngân hàng</span>
                <strong className="text-foreground">{bankName}</strong>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">Chủ tài khoản</span>
                <strong className="text-foreground">{accountName}</strong>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">Số tài khoản</span>
                <button
                  type="button"
                  onClick={() => void copyText('acc', accountNumber)}
                  className="inline-flex items-center gap-1.5 font-mono font-bold text-primary hover:underline"
                >
                  {accountNumber}
                  {copiedKey === 'acc' ? <Check className="h-3.5 w-3.5 text-success" /> : <Copy className="h-3.5 w-3.5" />}
                </button>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">Số tiền thanh toán</span>
                <strong className="text-sm font-extrabold tabular-nums text-accent">{formatVnd(amountToPay)}</strong>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">Nội dung CK</span>
                <button
                  type="button"
                  onClick={() => void copyText('content', transferContent)}
                  className="inline-flex items-center gap-1.5 font-mono font-bold text-foreground hover:text-primary"
                >
                  {transferContent}
                  {copiedKey === 'content' ? <Check className="h-3.5 w-3.5 text-success" /> : <Copy className="h-3.5 w-3.5" />}
                </button>
              </div>
            </div>

            {/* Khu vực mô phỏng Webhook ngân hàng cho trình diễn Demo (ẩn khi chạy Production với VITE_HIDE_VIETQR_DEMO=true) */}
            {!hideDemoControls ? (
              <div className="rounded-xl border border-dashed border-primary/35 bg-primary/[0.04] p-3">
                <p className="mb-2 text-[11px] font-semibold text-muted-foreground">
                  Chế độ Demo liên kết tài khoản MB Bank (gọi thẳng Webhook tự động xác nhận):
                </p>
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="accent"
                    className="flex-1"
                    disabled={simulating || amountToPay <= 0}
                    onClick={() => void handleSimulate()}
                  >
                    {simulating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
                    Giả lập khách đã chuyển khoản đủ
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={simulating}
                    onClick={() => void fetchQr(false)}
                    title="Kiểm tra lại giao dịch"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            ) : null}
          </div>
        )}

        <DialogFooter>
          <Button type="button" variant={confirmed ? 'default' : 'outline'} onClick={() => onOpenChange(false)}>
            {confirmed ? 'Hoàn tất' : 'Đóng'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
