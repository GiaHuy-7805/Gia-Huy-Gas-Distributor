import type { CustomerRef, DeliveryPersonRef, FulfillmentType, OrderLine, OrderStatus, PaymentStatus, StaffRef } from '../orders/types'

export type { CustomerRef, DeliveryPersonRef, OrderLine, StaffRef }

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
  /** Ảnh chụp người giao lúc gán (không phải tài khoản). */
  shipper: DeliveryPersonRef | null
  /** Tổng thanh toán gồm tiền vỏ tính sẵn và điều chỉnh vỏ nếu có; do backend tính (BR-21). */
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
  /** Hóa đơn chính thức: chỉ có sau khi đơn hoàn thành, có số hóa đơn và ngày phát hành. */
  kind: 'CHINH_THUC'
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
  /** Tiền cửa hàng trả lại khách (tiền thu mua vỏ lớn hơn số phải trả). Không phải payment âm hay tiền cọc. */
  storePayoutAmount: number
  payments: readonly InvoicePayment[]
  note?: string
  /** Có khi đơn gốc bị hủy sau khi hóa đơn đã phát hành; hóa đơn vẫn không sửa được (BR-20). */
  orderCancelledAt: string | null
}

/**
 * HÓA ĐƠN TẠM TÍNH của đơn nháp. Khác hóa đơn chính thức: KHÔNG có số hóa đơn, KHÔNG có ngày phát hành (`issuedAt`),
 * luôn in chữ "TẠM TÍNH" và chỉ có hiệu lực tham khảo cho tới khi đơn hoàn thành. Dữ liệu suy ra từ đơn nháp hiện tại.
 */
export interface ProvisionalInvoice {
  kind: 'TAM_TINH'
  /** Số hóa đơn đã sinh khi tạo đơn, giữ nguyên khi thành chính thức. */
  number: string
  order: InvoiceOrderRef
  /** Thời điểm lập đơn nháp. Không phải ngày phát hành hóa đơn. */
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
  /** Tiền vỏ cộng sẵn: ghi chú "Tiền vỏ (nếu có)" trên hóa đơn. */
  shellChargeAmount: number
  shellAdjustmentAmount: number
  storePayoutAmount: number
  totalAmount: number
  /** `false` khi quản lý chưa xác nhận tiền: chưa có số đã thu/còn nợ để in. */
  paymentConfirmed: boolean
  paidAmount: number
  debtAmount: number
  payments: readonly InvoicePayment[]
  note?: string
}

/** Tờ hóa đơn có thể hiển thị/in: chính thức hoặc tạm tính. */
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

/** Khổ in cấu hình ở Cài đặt (UC-29). Giá trị cụ thể chưa có trong tài liệu: đây là các khổ mock hỗ trợ. */
export type PaperSize = 'A4' | 'A5' | 'K80'
export const PAPER_SIZES: readonly PaperSize[] = ['A4', 'A5', 'K80']
export const PAPER_SIZE_LABELS: Record<PaperSize, string> = { A4: 'A4 (210 × 297 mm)', A5: 'A5 (148 × 210 mm)', K80: 'Cuộn nhiệt K80 (80 mm)' }
export const DEFAULT_PAPER_SIZE: PaperSize = 'A4'

export interface PrintSettings {
  paperSize: PaperSize
}
