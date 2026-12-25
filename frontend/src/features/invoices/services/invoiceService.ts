import { apiRequest } from '../../../shared/api/httpClient'
import { selectAdapter } from '../../../shared/api/serviceAdapter'
import type { ViewerIdentity } from '../../auth/types'
import { mapFulfillment, mapOrderStatus, mapPaymentStatus } from '../../orders/services/orderMapper'
import type { OrderLine, StaffRef } from '../../orders/types'
import { mockInvoiceService } from './mockInvoiceService'
import type { InvoiceDetail, InvoiceListQuery, InvoiceSummary, PageResult, ProvisionalInvoice, StoreInfo } from '../types'

export interface InvoiceService {
  list(query: InvoiceListQuery, viewer: ViewerIdentity): Promise<PageResult<InvoiceSummary>>
  get(invoiceId: string, viewer: ViewerIdentity): Promise<InvoiceDetail>
  getProvisionalForOrder(orderId: string, viewer: ViewerIdentity): Promise<ProvisionalInvoice>
  listSellers(viewer: ViewerIdentity): Promise<readonly StaffRef[]>
}

interface BackendInvoiceSummary {
  id: string
  number: string
  issuedAt: string
  orderId: string
  orderCode: string
  orderStatus: string
  customerId: string
  customerName: string
  customerPhone: string
  customerGroup: 'LE' | 'QUAN' | 'VANG_LAI'
  sellerId: string
  sellerName: string
  shipperId: string | null
  shipperName: string | null
  totalAmount: number
  paidAmount: number
  debtAmount: number
  paymentStatus: string
  paymentMethodSummary: string
}

interface BackendInvoiceLine {
  id: string
  productId: string
  productName: string
  categoryName: string
  quantity: number
  unitPrice: number
  priceSource?: 'GIA_MAC_DINH' | 'GIA_THOA_THUAN'
  lineAmount: number
  hasShell: boolean
  cylinderWeightKg: number | null
  shellQuantity: number
  shellUnitPrice: number | null
}

interface BackendInvoiceDetail extends BackendInvoiceSummary {
  customerAddress: string
  fulfillmentType: string
  deliveryAddress: string | null
  store: StoreInfo
  lines: BackendInvoiceLine[]
  subtotalAmount: number
  discountAmount: number
  goodsAmount: number
  shellChargeAmount: number
  shellAdjustmentAmount: number
  storePayoutAmount: number
  payments: { id: string; paidAt: string; amount: number; method: string }[]
  note: string | null
  orderCancelledAt: string | null
}

interface BackendProvisionalInvoice {
  number: string
  orderId: string
  orderCode: string
  orderStatus: string
  preparedAt: string
  customerId: string
  customerName: string
  customerPhone: string
  customerGroup: 'LE' | 'QUAN' | 'VANG_LAI'
  customerAddress: string
  sellerId: string
  sellerName: string
  shipperId: string | null
  shipperName: string | null
  fulfillmentType: string
  deliveryAddress: string | null
  store: StoreInfo
  lines: BackendInvoiceLine[]
  subtotalAmount: number
  discountAmount: number
  goodsAmount: number
  shellChargeAmount: number
  shellAdjustmentAmount: number
  storePayoutAmount: number
  totalAmount: number
  paymentConfirmed: boolean
  paidAmount: number
  debtAmount: number
  payments: { id: string; paidAt: string; amount: number; method: string }[]
  note: string | null
}

const mapLines = (rows: BackendInvoiceLine[]): OrderLine[] =>
  rows.map((l) => ({
    id: l.id,
    productId: l.productId,
    productName: l.productName,
    categoryName: l.categoryName,
    quantity: l.quantity,
    unitPrice: l.unitPrice,
    priceSource: l.priceSource ?? 'GIA_MAC_DINH',
    discountAmount: 0,
    lineAmount: l.lineAmount,
    shell: l.hasShell
      ? {
          size: l.cylinderWeightKg === 45 ? 'LON' : 'NHO',
          chargePerUnit: l.shellUnitPrice ?? 0,
          soldQuantity: l.shellQuantity,
        }
      : null,
  }))

const mapSummary = (row: BackendInvoiceSummary): InvoiceSummary => ({
  id: row.id,
  number: row.number,
  issuedAt: row.issuedAt,
  order: { id: row.orderId, code: row.orderCode, status: mapOrderStatus(row.orderStatus) },
  customer: { id: row.customerId, name: row.customerName, phone: row.customerPhone, group: row.customerGroup },
  seller: { id: row.sellerId, fullName: row.sellerName },
  shipper: row.shipperId && row.shipperName ? { id: row.shipperId, fullName: row.shipperName } : null,
  totalAmount: row.totalAmount,
  paidAmount: row.paidAmount,
  debtAmount: row.debtAmount,
  paymentStatus: mapPaymentStatus(row.paymentStatus, row.issuedAt),
  paymentMethodSummary: row.paymentMethodSummary,
})

const liveInvoiceService: InvoiceService = {
  async list(query) {
    const page = await apiRequest<PageResult<BackendInvoiceSummary>>('/api/v1/invoices', {
      query: {
        q: query.q || undefined,
        dateFrom: query.dateFrom || undefined,
        dateTo: query.dateTo || undefined,
        sellerId: query.sellerId || undefined,
        sortBy: query.sortBy || undefined,
        sortDir: query.sortDir || undefined,
        page: query.page,
        pageSize: query.pageSize,
      },
    })
    return { ...page, items: page.items.map(mapSummary) }
  },
  async get(invoiceId) {
    const row = await apiRequest<BackendInvoiceDetail>(`/api/v1/invoices/${invoiceId}`)
    return {
      ...mapSummary(row),
      kind: 'CHINH_THUC',
      store: row.store,
      customerAddress: row.customerAddress ?? '',
      fulfillment: mapFulfillment(row.fulfillmentType),
      deliveryAddress: row.deliveryAddress,
      lines: mapLines(row.lines),
      subtotalAmount: row.subtotalAmount,
      discountAmount: row.discountAmount,
      goodsAmount: row.goodsAmount,
      shellChargeAmount: row.shellChargeAmount,
      shellAdjustmentAmount: row.shellAdjustmentAmount,
      storePayoutAmount: row.storePayoutAmount,
      payments: row.payments,
      note: row.note ?? undefined,
      orderCancelledAt: row.orderCancelledAt,
    }
  },
  async getProvisionalForOrder(orderId) {
    const row = await apiRequest<BackendProvisionalInvoice>(`/api/v1/orders/${orderId}/provisional-invoice`)
    return {
      kind: 'TAM_TINH',
      number: row.number,
      order: { id: row.orderId, code: row.orderCode, status: mapOrderStatus(row.orderStatus) },
      preparedAt: row.preparedAt,
      store: row.store,
      customer: { id: row.customerId, name: row.customerName, phone: row.customerPhone, group: row.customerGroup },
      customerAddress: row.customerAddress ?? '',
      seller: { id: row.sellerId, fullName: row.sellerName },
      shipper: row.shipperId && row.shipperName ? { id: row.shipperId, fullName: row.shipperName } : null,
      fulfillment: mapFulfillment(row.fulfillmentType),
      deliveryAddress: row.deliveryAddress,
      lines: mapLines(row.lines),
      subtotalAmount: row.subtotalAmount,
      discountAmount: row.discountAmount,
      goodsAmount: row.goodsAmount,
      shellChargeAmount: row.shellChargeAmount,
      shellAdjustmentAmount: row.shellAdjustmentAmount,
      storePayoutAmount: row.storePayoutAmount,
      totalAmount: row.totalAmount,
      paymentConfirmed: row.paymentConfirmed,
      paidAmount: row.paidAmount,
      debtAmount: row.debtAmount,
      payments: row.payments,
      note: row.note ?? undefined,
    }
  },
  async listSellers() {
    return apiRequest<PageResult<{ id: string; fullName: string }>>('/api/v1/users', { query: { page: 1, pageSize: 100 } })
      .then((p) => p.items.map((u): StaffRef => ({ id: u.id, fullName: u.fullName })))
      .catch(() => [] as StaffRef[])
  },
}

export const invoiceService: InvoiceService = selectAdapter<InvoiceService>({
  mock: mockInvoiceService,
  live: liveInvoiceService,
})
