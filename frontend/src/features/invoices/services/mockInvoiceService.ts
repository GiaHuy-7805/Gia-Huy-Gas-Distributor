import { ApiError } from '../../../shared/api/ApiError'
import { toVietnamDateKey } from '../../../shared/utils/format'
import type { ViewerIdentity } from '../../auth/types'
import { getMockOrderSnapshot } from '../../orders/services/mockOrderService'
import type { OrderDetail, StaffRef } from '../../orders/types'
import type { InvoiceDetail, InvoiceSummary, ProvisionalInvoice, StoreInfo } from '../types'
import type { InvoiceService } from './invoiceService'

/**
 * Mock suy ra hóa đơn từ các đơn mock đã hoàn thành, nên đơn vừa hoàn thành hoặc hủy trong phiên cũng hiện ở đây.
 * Thông tin cửa hàng là DỮ LIỆU DEMO (không phải địa chỉ, số điện thoại thật của Gas Gia Huy).
 */
const DEMO_STORE: StoreInfo = {
  name: 'Gas Gia Huy',
  address: '(Địa chỉ demo) Thị trấn Ea Drăng, Đắk Lắk',
  phone: '0900 000 000',
  taxCode: null,
  thankYouMessage: 'Cảm ơn quý khách đã tin dùng Gas Gia Huy. Hẹn gặp lại!',
}

const delay = (ms = 300) => new Promise<void>((resolve) => setTimeout(resolve, ms))
const hasRole = (viewer: ViewerIdentity, ...roles: string[]) => viewer.roles.some((role) => roles.includes(role))
/** Chỉ ADMIN/MANAGER xem hóa đơn. Người giao hàng không có tài khoản nên không có phạm vi riêng. */
function requireViewer(viewer: ViewerIdentity): void {
  if (!hasRole(viewer, 'ADMIN', 'MANAGER')) {
    throw new ApiError({ status: 403, code: 'FORBIDDEN', message: 'Chỉ chủ cửa hàng hoặc quản lý được xem hóa đơn.' })
  }
}
const normalize = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').toLowerCase().trim()

function methodSummary(order: OrderDetail): string {
  const methods = [...new Set(order.payments.map((payment) => payment.method))]
  if (methods.length === 0) return 'Ghi nợ'
  return order.debtAmount > 0 ? `${methods.join(' + ')} (còn nợ)` : methods.join(' + ')
}

function toSummary(order: OrderDetail): InvoiceSummary | null {
  if (!order.invoice) return null
  return {
    id: order.invoice.id,
    number: order.invoice.number,
    issuedAt: order.invoice.issuedAt,
    order: { id: order.id, code: order.code, status: order.status },
    customer: order.customer,
    seller: order.seller,
    shipper: order.shipper,
    totalAmount: order.totalAmount,
    paidAmount: order.paidAmount,
    debtAmount: order.debtAmount,
    paymentStatus: order.paymentStatus,
    paymentMethodSummary: methodSummary(order),
  }
}

function visibleOrders(viewer: ViewerIdentity): OrderDetail[] {
  requireViewer(viewer)
  return getMockOrderSnapshot().filter((order) => order.invoice)
}

const shellAdjustmentOf = (order: OrderDetail) => order.shellAdjustments.reduce((sum, item) => sum + item.amount, 0)

export const mockInvoiceService: InvoiceService = {
  async list(query, viewer) {
    await delay()
    const needle = normalize(query.q)
    const digits = query.q.replace(/\D/g, '')
    const factor = query.sortDir === 'asc' ? 1 : -1
    const rows = visibleOrders(viewer)
      .flatMap((order) => {
        const summary = toSummary(order)
        return summary ? [summary] : []
      })
      .filter((invoice) => {
        const day = toVietnamDateKey(invoice.issuedAt) ?? ''
        if (query.dateFrom && day < query.dateFrom) return false
        if (query.dateTo && day > query.dateTo) return false
        if (query.sellerId && invoice.seller.id !== query.sellerId) return false
        if (!needle) return true
        return normalize(invoice.number).includes(needle) || normalize(invoice.order.code).includes(needle) || normalize(invoice.customer.name).includes(needle) || (digits.length > 0 && invoice.customer.phone.replace(/\D/g, '').includes(digits))
      })
      .sort((a, b) => {
        if (query.sortBy === 'number') return a.number.localeCompare(b.number) * factor
        if (query.sortBy === 'totalAmount') return (a.totalAmount - b.totalAmount) * factor
        return a.issuedAt.localeCompare(b.issuedAt) * factor
      })
    const start = (query.page - 1) * query.pageSize
    return { items: rows.slice(start, start + query.pageSize), total: rows.length, page: query.page, pageSize: query.pageSize }
  },

  async get(invoiceId, viewer) {
    await delay(260)
    const order = getMockOrderSnapshot().find((item) => item.invoice?.id === invoiceId)
    const summary = order ? toSummary(order) : null
    if (!order || !summary) throw new ApiError({ status: 404, code: 'INVOICE_NOT_FOUND', message: 'Không tìm thấy hóa đơn.' })
    requireViewer(viewer)
    const detail: InvoiceDetail = {
      ...summary,
      kind: 'CHINH_THUC',
      store: DEMO_STORE,
      customerAddress: order.customerAddress,
      fulfillment: order.fulfillment,
      deliveryAddress: order.deliveryAddress,
      lines: order.lines,
      subtotalAmount: order.subtotalAmount,
      discountAmount: order.discountAmount,
      goodsAmount: order.goodsAmount,
      shellChargeAmount: order.shellChargeAmount,
      shellAdjustmentAmount: shellAdjustmentOf(order),
      storePayoutAmount: order.storePayoutAmount,
      payments: order.payments.map((payment) => ({ id: payment.id, paidAt: payment.paidAt, amount: payment.amount, method: payment.method })),
      note: order.note,
      orderCancelledAt: order.cancellation?.cancelledAt ?? null,
    }
    return detail
  },

  async getProvisionalForOrder(orderId, viewer) {
    await delay(200)
    requireViewer(viewer)
    const order = getMockOrderSnapshot().find((item) => item.id === orderId)
    if (!order) throw new ApiError({ status: 404, code: 'ORDER_NOT_FOUND', message: 'Không tìm thấy đơn hàng.' })
    if (order.invoice) throw new ApiError({ status: 409, code: 'INVOICE_ALREADY_ISSUED', message: 'Đơn đã hoàn thành và có hóa đơn chính thức; không còn hóa đơn tạm tính.' })
    if (order.status === 'HUY') throw new ApiError({ status: 409, code: 'ORDER_CANCELLED', message: 'Đơn đã hủy nên không có hóa đơn.' })
    const provisional: ProvisionalInvoice = {
      kind: 'TAM_TINH',
      number: order.invoiceNumber,
      order: { id: order.id, code: order.code, status: order.status },
      preparedAt: order.createdAt,
      store: DEMO_STORE,
      customer: order.customer,
      customerAddress: order.customerAddress,
      seller: order.seller,
      shipper: order.shipper,
      fulfillment: order.fulfillment,
      deliveryAddress: order.deliveryAddress,
      lines: order.lines,
      subtotalAmount: order.subtotalAmount,
      discountAmount: order.discountAmount,
      goodsAmount: order.goodsAmount,
      shellChargeAmount: order.shellChargeAmount,
      shellAdjustmentAmount: shellAdjustmentOf(order),
      storePayoutAmount: order.storePayoutAmount,
      totalAmount: order.totalAmount,
      paymentConfirmed: order.paymentConfirmedAt !== null,
      paidAmount: order.paidAmount,
      debtAmount: order.debtAmount,
      payments: order.payments.map((payment) => ({ id: payment.id, paidAt: payment.paidAt, amount: payment.amount, method: payment.method })),
      note: order.note,
    }
    return provisional
  },
  async listSellers(viewer) {
    await delay(100)
    const map = new Map<string, StaffRef>()
    visibleOrders(viewer).forEach((order) => map.set(order.seller.id, order.seller))
    return [...map.values()]
  },
}
