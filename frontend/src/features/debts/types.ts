/**
 * Kiểu dữ liệu module Công nợ (UC-12, UC-16, UC-17, UC-18; BR-10 → BR-14).
 * Backend CHƯA có API công nợ: đây là hợp đồng dự kiến cho service/mock, cần đối chiếu lại với OpenAPI.
 * Số tiền còn lại và trạng thái do backend tính; frontend chỉ hiển thị.
 */
export type CustomerGroup = 'LE' | 'QUAN' | 'VANG_LAI'

/** PERIOD: kỳ thu nợ gộp nhiều đơn của khách LE (BR-11). ORDER: một đơn của khách QUAN (BR-12). */
export type ReceivableKind = 'PERIOD' | 'ORDER'

/** Hạn so với hôm nay (giờ Việt Nam): trước = QUA_HAN, đúng hôm nay = DEN_HAN, sau = CHUA_DEN_HAN. */
export type ReceivableStatus = 'CHUA_DEN_HAN' | 'DEN_HAN' | 'QUA_HAN' | 'DA_THANH_TOAN'
/** `ATTENTION` = đến hạn hoặc quá hạn (cần thu ngay). */
export type ReceivableStatusFilter = ReceivableStatus | 'ALL' | 'ATTENTION'

export interface ReceivableOrder {
  orderId: string
  orderCode: string
  /** Ngày lập đơn, `yyyy-MM-dd`. */
  orderDate: string
  /** Tổng khách phải trả của đơn (sau điều chỉnh vỏ). */
  amount: number
  /** Số còn nợ của riêng đơn này. */
  remaining: number
  deliveryType: 'TAI_CUA_HANG' | 'GIAO_TAN_NOI'
  /** Tên người giao được gán vào đơn (danh sách tên, không phải tài khoản). */
  shipperName: string | null
}

export interface ReceivablePayment {
  id: string
  /** Mã đơn mà khoản thu này gắn vào (khoản nợ theo kỳ gộp nhiều đơn). */
  orderCode: string
  /** `true`: thu nợ sau khi xác nhận tiền; `false`: tiền người giao mang về lúc xác nhận tiền của đơn. */
  isDebtCollection: boolean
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
  group: CustomerGroup | 'ALL'
  /** Khoảng ngày tính "đã thu trong kỳ" = các lần THU NỢ (theo ngày thu). */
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
  /** Chỉ có tiền mặt (`TIEN_MAT`); chuyển khoản để giai đoạn sau. */
  methodCode: string
  /** Ngày thu, `yyyy-MM-dd`. */
  paidAt: string
  note: string
  /**
   * Khóa chống trùng, tạo một lần cho mỗi ý định thu (mỗi lần mở hộp thoại). Gửi lại cùng khóa + cùng số tiền (bấm đúp, thử lại)
   * không ghi thêm lần thu nào; khoản thu theo kỳ được phân bổ vào các đơn của kỳ với cùng khóa.
   */
  idempotencyKey: string
}
