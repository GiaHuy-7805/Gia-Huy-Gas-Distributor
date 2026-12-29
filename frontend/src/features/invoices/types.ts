import type { CustomerRef, DeliveryPersonRef, FulfillmentType, OrderLine, OrderStatus, PaymentStatus, StaffRef } from '../orders/types'

export type { CustomerRef, DeliveryPersonRef, OrderLine, StaffRef }

export interface StoreInfo {
  name: string
  address: string
  phone: string
  taxCode: string | null
  thankYouMessage: string
}

export interface InvoiceOrderRef {
  id: string
  code: string
  status: OrderStatus
}

export interface InvoiceSummary {
  id: string
  number: string
  issuedAt: string
  order: InvoiceOrderRef
  customer: CustomerRef
  seller: StaffRef
  shipper: DeliveryPersonRef | null
  totalAmount: number
  paidAmount: number
  debtAmount: number
  paymentStatus: PaymentStatus | null
  paymentMethodSummary: string
}

export interface InvoicePayment {
  id: string
  paidAt: string
  amount: number
  method: string
}

export interface InvoiceDetail extends InvoiceSummary {
  kind: 'CHINH_THUC'
  store: StoreInfo
  customerAddress: string
  fulfillment: FulfillmentType
  deliveryAddress: string | null
  lines: readonly OrderLine[]
  subtotalAmount: number
  discountAmount: number
  goodsAmount: number
  shellChargeAmount: number
  shellAdjustmentAmount: number
  storePayoutAmount: number
  payments: readonly InvoicePayment[]
  note?: string
  orderCancelledAt: string | null
}

export interface ProvisionalInvoice {
  kind: 'TAM_TINH'
  number: string
  order: InvoiceOrderRef
  preparedAt: string
  store: StoreInfo
  customer: CustomerRef
  customerAddress: string
  seller: StaffRef
  shipper: DeliveryPersonRef | null
  fulfillment: FulfillmentType
  deliveryAddress: string | null
  lines: readonly OrderLine[]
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
  payments: readonly InvoicePayment[]
  note?: string
}

export type InvoiceDocument = InvoiceDetail | ProvisionalInvoice

export type InvoiceSortField = 'issuedAt' | 'number' | 'totalAmount'
export type SortDirection = 'asc' | 'desc'

export interface InvoiceListQuery {
  q: string
  dateFrom: string
  dateTo: string
  sellerId: string
  sortBy: InvoiceSortField
  sortDir: SortDirection
  page: number
  pageSize: number
}

export interface PageResult<T> {
  items: readonly T[]
  total: number
  page: number
  pageSize: number
}

export type PaperSize = 'A4' | 'A5' | 'K80'
export const PAPER_SIZES: readonly PaperSize[] = ['A4', 'A5', 'K80']
export const PAPER_SIZE_LABELS: Record<PaperSize, string> = { A4: 'A4 (210 × 297 mm)', A5: 'A5 (148 × 210 mm)', K80: 'Cuộn nhiệt K80 (80 mm)' }
export const DEFAULT_PAPER_SIZE: PaperSize = 'A4'

export interface PrintSettings {
  paperSize: PaperSize
}
