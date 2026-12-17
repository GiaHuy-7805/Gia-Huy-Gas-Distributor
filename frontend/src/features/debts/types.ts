/**
 * Kiểu dữ liệu module Công nợ (UC-12, UC-16, UC-17, UC-18; BR-10 → BR-14).
 * Backend CHƯA có API công nợ: đây là hợp đồng dự kiến cho service/mock, cần đối chiếu lại với OpenAPI.
 * Số tiền còn lại và trạng thái do backend tính; frontend chỉ hiển thị.
 */
export type CustomerGroup = 'LE' | 'QUAN'

/** PERIOD: kỳ thu nợ gộp nhiều đơn của khách LE (BR-11). ORDER: một đơn của khách QUAN (BR-12). */
export type ReceivableKind = 'PERIOD' | 'ORDER'

/** Hạn so với hôm nay (giờ Việt Nam): trước = QUA_HAN, đúng hôm nay = DEN_HAN, sau = CHUA_DEN_HAN. */
export type ReceivableStatus = 'CHUA_DEN_HAN' | 'DEN_HAN' | 'QUA_HAN' | 'DA_THANH_TOAN'
/** `ATTENTION` = đến hạn hoặc quá hạn (cần thu ngay). */
export type ReceivableStatusFilter = ReceivableStatus | 'ALL' | 'ATTENTION'

/**
 * Phạm vi dữ liệu. SHIPPER chỉ thấy khoản nợ của đơn giao cho mình. Backend phải tự suy ra phạm vi từ token;
 * `shipperId` ở đây chỉ phục vụ mock.
 */
export type DebtScope = { kind: 'ALL' } | { kind: 'MY_DELIVERIES'; shipperId: string }

export interface ReceivableOrder {
  orderId: string
  orderCode: string
  orderDate: string
  amount: number
  deliveryType: 'TAI_CUA_HANG' | 'GIAO_TAN_NOI'
  shipperName: string | null
}

export interface ReceivablePayment {
  id: string
  /** Ngày thu, `yyyy-MM-dd`. */
  paidAt: string
  amount: number
  methodCode: string
  methodName: string
  note: string
  receivedBy: string
  recordedAt: string
}

export interface ReceivableSummary {
  id: string
  kind: ReceivableKind
  customerId: string
  customerCode: string
  customerName: string
  group: CustomerGroup
  /** Tên kỳ hoặc mã đơn để hiển thị. */
  label: string
  /** Đầu kỳ (chỉ với PERIOD). */
  periodStart: string | null
  /** Ngày đơn sớm nhất trong khoản nợ, dùng để kiểm tra ngày thu. */
  earliestOrderDate: string
  /** Hạn thanh toán / hạn kỳ, `yyyy-MM-dd`. */
  dueDate: string
  orderCount: number
  totalAmount: number
  paidAmount: number
  remaining: number
  status: ReceivableStatus
  isDemo: boolean
}

export interface ReceivableDetail extends ReceivableSummary {
  /** Kỳ thu nợ (LE) hoặc số ngày thanh toán của đơn (QUAN). */
  termDays: number | null
  orders: ReceivableOrder[]
  payments: ReceivablePayment[]
}

export interface ReceivableQuery {
  scope: DebtScope
  q: string
  group: CustomerGroup | 'ALL'
  status: ReceivableStatusFilter
  /** Lọc theo hạn thanh toán. `null` = không giới hạn. */
  dueFrom: string | null
  dueTo: string | null
  page: number
  pageSize: number
}

export interface DebtSummaryQuery {
  scope: DebtScope
  group: CustomerGroup | 'ALL'
  /** Khoảng ngày tính "đã thu trong kỳ" (theo ngày thu). */
  collectedFrom: string
  collectedTo: string
}

export interface AmountCount {
  amount: number
  count: number
}

export interface DebtSummary {
  totalOutstanding: AmountCount
  dueToday: AmountCount
  overdue: AmountCount
  collected: AmountCount & { from: string; to: string }
}

export interface DebtReminders {
  dueToday: ReceivableSummary[]
  overdue: ReceivableSummary[]
  dueTodayTotal: AmountCount
  overdueTotal: AmountCount
  generatedAt: string
}

export interface PaymentMethod {
  code: string
  name: string
}

export interface PaymentInput {
  amount: number
  methodCode: string
  /** Ngày thu, `yyyy-MM-dd`. */
  paidAt: string
  note: string
}
