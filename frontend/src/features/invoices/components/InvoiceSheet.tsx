import { createPortal } from 'react-dom'
import { env } from '../../../shared/config/env'
import { formatDateTime, formatQuantity, formatVnd } from '../../../shared/utils/format'
import { SHELL_SIZE_LABELS } from '../../orders/lib/shellPricing'
import type { OrderLine } from '../../orders/types'
import type { InvoiceDocument, PaperSize } from '../types'
import '../invoice-print.css'

const shellLabel = (line: OrderLine) => (line.shell ? SHELL_SIZE_LABELS[line.shell.size] : null)

/** Tờ hóa đơn bán hàng. Chỉ hiển thị số liệu backend trả về, không tự tính tiền (BR-21). */
export function InvoiceSheet({ invoice, paper }: { invoice: InvoiceDocument; paper: PaperSize }) {
  const provisional = invoice.kind === 'TAM_TINH'
  const orderCancelledAt = invoice.kind === 'CHINH_THUC' ? invoice.orderCancelledAt : null
  const cancelled = orderCancelledAt !== null
  const delivering = invoice.fulfillment === 'GIAO_TAN_NOI'

  return (
    <article className="invoice-sheet" data-paper={paper} aria-label={provisional ? `Hóa đơn tạm tính ${invoice.number}` : `Hóa đơn ${invoice.number}`}>
      {cancelled ? <div className="invoice-watermark" aria-hidden="true">ĐƠN ĐÃ HỦY</div> : null}
      {provisional ? <div className="invoice-stamp" role="note">TẠM TÍNH</div> : null}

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
        <div><dt>Người bán</dt><dd>{invoice.seller.fullName}</dd></div>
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
            <dt>Tiền vỏ (nếu có)<span className="note">Chỉ thu khi khách mua thêm bình kèm vỏ</span></dt>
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
        <strong>Hình thức thanh toán:</strong> {provisional ? (invoice.paymentConfirmed ? 'Tiền mặt' : 'Chưa xác nhận') : invoice.paymentMethodSummary}
        {invoice.payments.length > 0 ? (
          <ul>
            {invoice.payments.map((payment) => <li key={payment.id}>{formatDateTime(payment.paidAt)}: {formatVnd(payment.amount)} ({payment.method})</li>)}
          </ul>
        ) : null}
      </div>

      <footer className="invoice-footer">
        <p className="thanks">{invoice.store.thankYouMessage}</p>
        {provisional ? <p className="legal">Hóa đơn TẠM TÍNH, chưa phải hóa đơn chính thức. Số tiền có thể đổi sau khi xác nhận vỏ và tiền.</p> : null}
        <p className="legal">Hóa đơn bán hàng nội bộ của cửa hàng, không phải hóa đơn điện tử hay chứng từ thuế do cơ quan thuế cấp mã.</p>
        {env.useMock ? <p className="demo">DỮ LIỆU DEMO, KHÔNG PHẢI HÓA ĐƠN THẬT</p> : null}
      </footer>
    </article>
  )
}

/**
 * Bản dành riêng cho in: gắn thẳng vào <body> để khi in có thể ẩn cả ứng dụng (`#root`) mà không phụ thuộc layout.
 * `@page` đặt khổ giấy theo cấu hình; K80 chỉ cố định chiều rộng, chiều dài tùy trình điều khiển máy in.
 */
export function InvoicePrintPortal({ invoice, paper }: { invoice: InvoiceDocument; paper: PaperSize }) {
  const pageSize = paper === 'K80' ? '80mm 297mm' : paper
  const margin = paper === 'K80' ? '3mm' : '10mm'
  return createPortal(
    <div className="invoice-print-portal" aria-hidden="true">
      <style>{`@page { size: ${pageSize}; margin: ${margin}; }`}</style>
      <InvoiceSheet invoice={invoice} paper={paper} />
    </div>,
    document.body,
  )
}

