import { createPortal } from 'react-dom'
import { formatDateTime, formatQuantity, formatVnd } from '../../../shared/utils/format'
import { SHELL_SIZE_LABELS } from '../../orders/lib/shellPricing'
import { buildDynamicVietQrUrl, getCachedVietQrSettings, type VietQrSettings } from '../../orders/services/vietQrService'
import type { OrderLine } from '../../orders/types'
import type { InvoiceDocument, PaperSize } from '../types'
import '../invoice-print.css'

type InvoiceVietQrAccount = Pick<VietQrSettings, 'bankCode' | 'accountNumber' | 'accountName' | 'template'>

const shellLabel = (line: OrderLine) => (line.shell ? SHELL_SIZE_LABELS[line.shell.size] : null)

const formatPaymentMethodLabel = (method: string): string => {
  const code = method.trim().toUpperCase()
  if (code === 'VIETQR' || code === 'BANK_TRANSFER' || code === 'CHUYEN_KHOAN') return 'Chuyển khoản VietQR'
  if (code === 'CASH' || code === 'TIEN_MAT') return 'Tiền mặt'
  return method
}

/** Tờ hóa đơn bán hàng. Chỉ hiển thị số liệu backend trả về, không tự tính tiền. */
export function InvoiceSheet({
  invoice,
  paper,
  vietQrAccount,
}: {
  invoice: InvoiceDocument
  paper: PaperSize
  vietQrAccount?: InvoiceVietQrAccount
}) {
  const provisional = invoice.kind === 'TAM_TINH'
  const orderCancelledAt = invoice.kind === 'CHINH_THUC' ? invoice.orderCancelledAt : null
  const cancelled = orderCancelledAt !== null
  const paidInFull = !provisional && !cancelled && invoice.debtAmount === 0 && invoice.totalAmount > 0
  const delivering = invoice.fulfillment === 'GIAO_TAN_NOI'

  const provisionalPaymentSummary = (() => {
    if (!provisional) return invoice.paymentMethodSummary
    if (!invoice.paymentConfirmed) return 'Chưa xác nhận'
    const methods = [...new Set(invoice.payments.map((p) => formatPaymentMethodLabel(p.method)))]
    return methods.length > 0 ? methods.join(' + ') : 'Tiền mặt'
  })()

  return (
    <article className="invoice-sheet" data-paper={paper} aria-label={provisional ? `Hóa đơn tạm tính ${invoice.number}` : `Hóa đơn bán hàng ${invoice.number}`}>
      {cancelled ? <div className="invoice-watermark" aria-hidden="true">ĐƠN ĐÃ HỦY</div> : null}
      {provisional ? <div className="invoice-stamp" role="note">TẠM TÍNH</div> : null}
      {paidInFull ? <div className="invoice-stamp invoice-stamp-paid" role="note">ĐÃ THANH TOÁN</div> : null}

      <header className="invoice-store">
        <h2>{invoice.store.name}</h2>
        <p>{invoice.store.address}</p>
        <p>Điện thoại: {invoice.store.phone}{invoice.store.taxCode ? ` · MST: ${invoice.store.taxCode}` : ''}</p>
      </header>

      <h1 className="invoice-title">{provisional ? 'HÓA ĐƠN TẠM TÍNH' : 'HÓA ĐƠN BÁN HÀNG'}</h1>
      {provisional ? (
        <p className="invoice-meta">Số: <strong>{invoice.number}</strong> (chưa phát hành chính thức) · Lập đơn {formatDateTime(invoice.preparedAt)}</p>
      ) : (
        <p className="invoice-meta">Số: <strong>{invoice.number}</strong> · {formatDateTime(invoice.issuedAt)}</p>
      )}
      <p className="invoice-meta">Mã đơn: {invoice.order.code}</p>
      {cancelled ? <p className="invoice-cancelled-note">Đơn gốc đã bị hủy ngày {formatDateTime(orderCancelledAt)}</p> : null}

      <dl className="invoice-parties">
        <div><dt>Khách hàng</dt><dd>{invoice.customer.name}</dd></div>
        <div><dt>Điện thoại</dt><dd>{invoice.customer.phone}</dd></div>
        <div><dt>{delivering ? 'Địa chỉ giao' : 'Địa chỉ'}</dt><dd>{delivering ? (invoice.deliveryAddress ?? invoice.customerAddress) : invoice.customerAddress}</dd></div>
        <div><dt>Người giao</dt><dd>{delivering ? (invoice.shipper?.fullName ?? '—') : 'Mua tại cửa hàng'}</dd></div>
      </dl>

      <table className="invoice-table">
        <thead>
          <tr>
            <th className="col-index">STT</th><th>Tên hàng</th><th className="num">SL</th><th className="num">Đơn giá</th><th className="num">Thành tiền</th>
          </tr>
        </thead>
        <tbody>
          {invoice.lines.map((line, index) => (
            <tr key={line.id}>
              <td className="col-index">{index + 1}</td>
              <td>
                {line.productName}
                {shellLabel(line) ? <span className="sub">{shellLabel(line)}</span> : null}
              </td>
              <td className="num">{formatQuantity(line.quantity)}</td>
              <td className="num">{formatVnd(line.unitPrice)}</td>
              <td className="num">{formatVnd(line.lineAmount)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <dl className="invoice-totals">
        <div><dt>Tiền hàng</dt><dd>{formatVnd(invoice.subtotalAmount)}</dd></div>
        {invoice.discountAmount > 0 ? <div><dt>Giảm giá</dt><dd>−{formatVnd(invoice.discountAmount)}</dd></div> : null}
        {invoice.discountAmount > 0 ? <div><dt>Thành tiền hàng</dt><dd>{formatVnd(invoice.goodsAmount)}</dd></div> : null}
        {invoice.shellChargeAmount > 0 ? (
          <div>
            <dt>Tiền vỏ<span className="note">Chỉ thu khi khách mua thêm bình kèm vỏ</span></dt>
            <dd>{formatVnd(invoice.shellChargeAmount)}</dd>
          </div>
        ) : null}
        {invoice.shellAdjustmentAmount !== 0 ? (
          <div><dt>Điều chỉnh tiền vỏ{provisional ? ' (đã xác nhận)' : ''}</dt><dd>−{formatVnd(-invoice.shellAdjustmentAmount)}</dd></div>
        ) : null}
        <div className="grand"><dt>{provisional ? 'Tổng tạm tính' : 'Tổng thanh toán'}</dt><dd>{formatVnd(invoice.totalAmount)}</dd></div>
        {invoice.storePayoutAmount > 0 ? (
          <div className="payout"><dt>Cửa hàng trả lại khách<span className="note">Tiền thu mua vỏ lớn hơn số phải trả (không phải tiền cọc)</span></dt><dd>{formatVnd(invoice.storePayoutAmount)}</dd></div>
        ) : null}
        {!provisional || invoice.paymentConfirmed ? (
          <>
            <div><dt>Đã thu</dt><dd>{formatVnd(invoice.paidAmount)}</dd></div>
            <div className="debt"><dt>Còn nợ</dt><dd>{formatVnd(invoice.debtAmount)}</dd></div>
          </>
        ) : (
          <div><dt>Thu tiền</dt><dd>Chưa xác nhận</dd></div>
        )}
      </dl>

      <div className="invoice-payment">
        <strong>Hình thức thanh toán:</strong> {provisionalPaymentSummary}
        {invoice.payments.length > 0 ? (
          <ul>
            {invoice.payments.map((payment) => <li key={payment.id}>{formatDateTime(payment.paidAt)}: {formatVnd(payment.amount)} ({formatPaymentMethodLabel(payment.method)})</li>)}
          </ul>
        ) : null}
      </div>

      {!cancelled && (provisional ? invoice.totalAmount : invoice.debtAmount) > 0 ? (() => {
        const activeQr = vietQrAccount ?? getCachedVietQrSettings()
        const qrAmount = provisional ? invoice.totalAmount : invoice.debtAmount
        const qrUrl = buildDynamicVietQrUrl(qrAmount, invoice.order.code, activeQr)
        return (
          <div style={{ marginTop: 12, paddingTop: 10, borderTop: '1px dashed #cbd5e1', textAlign: 'center' }}>
            <p style={{ margin: '0 0 6px', fontSize: 11, fontWeight: 700, textTransform: 'uppercase' }}>
              Quét mã VietQR thanh toán nhanh ({formatVnd(qrAmount)})
            </p>
            <img
              src={qrUrl}
              alt={`VietQR thanh toán đơn ${invoice.order.code}`}
              style={{ width: paper === 'K80' ? 148 : 164, height: paper === 'K80' ? 148 : 164, margin: '0 auto', display: 'block', objectFit: 'contain' }}
            />
            <p style={{ margin: '4px 0 0', fontSize: 10 }}>
              {activeQr.bankCode} · <strong>{activeQr.accountNumber}</strong> · {activeQr.accountName}
            </p>
            <p style={{ margin: '2px 0 0', fontSize: 10 }}>
              Nội dung CK: <strong>GH {invoice.order.code}</strong>
            </p>
          </div>
        )
      })() : null}

      <footer className="invoice-footer">
        <p className="thanks">{invoice.store.thankYouMessage}</p>
        {provisional ? <p className="legal">Hóa đơn TẠM TÍNH, chưa phải hóa đơn chính thức. Số tiền có thể đổi sau khi xác nhận vỏ và tiền.</p> : null}
        <p className="legal">Hóa đơn bán hàng nội bộ của cửa hàng, không phải hóa đơn điện tử hay chứng từ thuế do cơ quan thuế cấp mã.</p>
      </footer>
    </article>
  )
}

/**
 * Bản dành riêng cho in: gắn thẳng vào <body> để khi in có thể ẩn cả ứng dụng (`#root`) mà không phụ thuộc layout.
 * `@page` đặt khổ giấy theo cấu hình; K80 chỉ cố định chiều rộng, chiều dài tùy trình điều khiển máy in.
 */
export function InvoicePrintPortal({
  invoice,
  paper,
  vietQrAccount,
}: {
  invoice: InvoiceDocument
  paper: PaperSize
  vietQrAccount?: InvoiceVietQrAccount
}) {
  const pageSize = paper === 'K80' ? '80mm 297mm' : paper
  const margin = paper === 'K80' ? '3mm' : '10mm'
  return createPortal(
    <div className="invoice-print-portal" aria-hidden="true">
      <style>{`@page { size: ${pageSize}; margin: ${margin}; }`}</style>
      <InvoiceSheet invoice={invoice} paper={paper} vietQrAccount={vietQrAccount} />
    </div>,
    document.body,
  )
}

