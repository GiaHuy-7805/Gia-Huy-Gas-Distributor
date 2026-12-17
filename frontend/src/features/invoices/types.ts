import type { CustomerRef, OrderLine, OrderStatus, PaymentStatus, StaffRef } from '../orders/types'
import type { FulfillmentType } from '../orders/types'

export type { CustomerRef, OrderLine, StaffRef }

/** Thông tin cửa hàng in trên hóa đơn; lấy từ Cài đặt (UC-29, BR-27) và được chụp lại lúc phát hành (BR-28). */
export interface StoreInfo {
  name: string
  address: string
  phone: string
  /** Mã số thuế của cửa hàng nếu có cấu hình. Không phải mã tra cứu của cơ quan thuế. */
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
  /** Số hiệu không trùng (BR-19). */
  number: string
  issuedAt: string
  order: InvoiceOrderRef
  customer: CustomerRef
  seller: StaffRef
  shipper: StaffRef | null
  /** Tổng thanh toán gồm cả cọc vỏ nếu có; do backend tính (BR-21). */
  totalAmount: number
  paidAmount: number
  debtAmount: number
  paymentStatus: PaymentStatus | null
  /** Ví dụ "Tiền mặt", "Tiền mặt + Chuyển khoản" hoặc "Ghi nợ"; do backend tổng hợp. */
  paymentMethodSummary: string
}

export interface InvoicePayment {
  id: string
  paidAt: string
  amount: number
  method: string
}

export interface InvoiceDetail extends InvoiceSummary {
  store: StoreInfo
  customerAddress: string
  fulfillment: FulfillmentType
  deliveryAddress: string | null
  lines: readonly OrderLine[]
  /** Tiền hàng trước giảm giá. */
  subtotalAmount: number
  discountAmount: number
  /** Tiền hàng sau giảm giá. */
  goodsAmount: number
  /** Tiền vỏ tính sẵn trên đơn (ghi chú "nếu có" trên hóa đơn). */
  shellChargeAmount: number
  /** Tổng các khoản điều chỉnh tiền vỏ (số âm: bỏ tiền vỏ hoặc trừ tiền thu mua vỏ). */
  shellAdjustmentAmount: number
  payments: readonly InvoicePayment[]
  note?: string
  /** Có khi đơn gốc bị hủy sau khi hóa đơn đã phát hành; hóa đơn vẫn không sửa được (BR-20). */
  orderCancelledAt: string | null
}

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

/** Khổ in cấu hình ở Cài đặt (UC-29). Giá trị cụ thể chưa có trong tài liệu: đây là các khổ mock hỗ trợ. */
export type PaperSize = 'A4' | 'A5' | 'K80'
export const PAPER_SIZES: readonly PaperSize[] = ['A4', 'A5', 'K80']
export const PAPER_SIZE_LABELS: Record<PaperSize, string> = { A4: 'A4 (210 × 297 mm)', A5: 'A5 (148 × 210 mm)', K80: 'Cuộn nhiệt K80 (80 mm)' }
export const DEFAULT_PAPER_SIZE: PaperSize = 'A4'

export interface PrintSettings {
  paperSize: PaperSize
}
