import type { CustomerGroup, CustomerRef, StaffRef } from '../../shared/types/directory'

export type { CustomerGroup, CustomerRef, StaffRef }

/**
 * Kiểu dữ liệu của luồng Tạo đơn. Nguồn nghiệp vụ: docs/01-nghiep-vu/Business rules (BR-02…BR-21).
 *
 * LƯU Ý: backend CHƯA có API đơn hàng. Các interface dưới đây là HỢP ĐỒNG ĐỀ XUẤT phía frontend,
 * cần đối chiếu với backend khi API xuất hiện. Số tiền là VND số nguyên.
 */

/** Tình huống vỏ khi bán sản phẩm có vỏ (BR-05, BR-05b). */
export type ContainerSituation = 'V1' | 'V2' | 'V3' | 'V4'

/** Tình trạng vỏ khách mang đến — chỉ áp dụng cho V4 (BR-05: `tinh_trang_vo`). */
export type CustomerContainerCondition = 'USABLE' | 'DEFECTIVE' | 'NOT_BROUGHT'

/**
 * Loại hàng theo BR-01. Quy ước kích cỡ: GAS_LON = bình 45kg (lớn), GAS_NHO = bình 12kg (nhỏ).
 * (Trước đây mock gọi 12kg là "Gas lớn"; đã đảo lại cho đúng.)
 */
export type ProductCategory = 'GAS_LON' | 'GAS_NHO' | 'GAO' | 'NUOC'

export type DeliveryMode = 'PICKUP' | 'DELIVERY'

export type PriceSource = 'NEGOTIATED' | 'DEFAULT'

export interface NegotiatedPrice {
  productId: string
  price: number
  /** Ngày dạng `yyyy-MM-dd` (giờ Việt Nam). */
  validFrom: string
  /** `null` = không giới hạn. */
  validTo: string | null
  note?: string
}

export interface Customer {
  id: string
  code: string
  name: string
  phone: string
  address?: string
  group: CustomerGroup
  /** Khách chưa có lịch sử mua/vỏ: gợi ý V3/V4 thay cho V1/V2. */
  isNew: boolean
  /** `cho_phep_no` */
  allowCredit: boolean
  /** `han_muc_no` (VND). */
  creditLimit: number
  /** Tổng nợ hiện tại (VND). */
  currentDebt: number
  /** Số vỏ đang mượn (V2 chưa thu hồi). */
  borrowedContainers: number
  /** Tiền cọc vỏ đang giữ cho khách (VND), khoản phải hoàn. */
  depositHeld: number
  /** LE: `ky_thu_no_ngay` (tối đa 30). */
  debtPeriodDays?: number
  /** QUAN: số ngày hạn thanh toán của từng đơn. */
  paymentTermDays?: number
  negotiatedPrices: readonly NegotiatedPrice[]
}

export interface Product {
  id: string
  code: string
  name: string
  brand: string
  category: ProductCategory
  unit: string
  /** Giá mặc định hiện hành (VND). */
  defaultPrice: number
  /** `co_vo` (BR-02). */
  hasContainer: boolean
  /** Tồn bình đầy / hàng thường. */
  stockFull: number
  /** Tồn vỏ rỗng; `null` với sản phẩm không có vỏ. */
  stockEmpty: number | null
}

export interface PaymentMethod {
  code: string
  label: string
}

export interface Shipper {
  id: string
  fullName: string
}

/** Cấu hình lấy từ danh mục hệ thống (BR-27), không cứng trong giao diện. */
export interface OrderConfig {
  paymentMethods: readonly PaymentMethod[]
  /** Tiền cọc vỏ theo loại bình (BR-05b). Loại không có khóa = không có cọc. */
  containerDepositByCategory: Partial<Record<ProductCategory, number>>
  /** Bảng giá vỏ theo quy trình mới (8 ô, chỉnh ở Cài đặt). Thay dần `containerDepositByCategory`. */
  shellPricing: ShellPricing
}

/** Một dòng đang soạn trong giao diện. */
export interface DraftLine {
  /** Khóa cục bộ cho React, không gửi lên backend. */
  key: string
  product: Product
  quantity: number
  /** Chỉ dùng khi `product.hasContainer`. */
  situation: ContainerSituation | null
  /** Chỉ dùng khi situation = V4. */
  customerContainer: CustomerContainerCondition
  note: string
}

export type PaymentInput =
  | { mode: 'FULL' }
  | { mode: 'CUSTOM'; amount: number }

export interface CreditApproval {
  /** Tổng nợ sau đơn tại thời điểm duyệt; đổi đơn làm nợ tăng thêm thì phải duyệt lại. */
  approvedDebtAfter: number
  approverRole: 'ADMIN' | 'MANAGER'
  note: string
}

/* ------------------------------------------------------------------ */
/* Kết quả tính preview (UX). Backend mới là nguồn tính tiền cuối cùng. */
/* ------------------------------------------------------------------ */

export interface AppliedPrice {
  unitPrice: number
  source: PriceSource
  /** Hiệu lực của giá thỏa thuận; `null` với giá mặc định hoặc giá không hết hạn. */
  validTo: string | null
  validFrom: string | null
  note?: string
  /** Có giá thỏa thuận của khách cho sản phẩm này nhưng chưa/không còn hiệu lực nên không được áp. */
  negotiatedSkipped?: 'EXPIRED' | 'NOT_STARTED'
}

export interface SituationEffect {
  /** Số vỏ rỗng khách giao lại cửa hàng, nhập vào kho vỏ rỗng. */
  emptiesReceived: number
  /** Thay đổi số vỏ khách đang mượn (V2: +). */
  containerDebtDelta: number
  /** Tiền cọc thu thêm (V3), phải hoàn — không phải doanh thu. */
  deposit: number
}

export interface LinePreview {
  key: string
  price: AppliedPrice
  goodsTotal: number
  effect: SituationEffect
  /** Số bình đầy xuất kho của dòng này. */
  stockOut: number
}

export interface OrderPreview {
  lines: readonly LinePreview[]
  /** Tiền hàng — là doanh thu. */
  goodsTotal: number
  /** Tổng cọc vỏ — khoản phải hoàn, KHÔNG phải doanh thu. */
  depositTotal: number
  /** Khách phải trả = tiền hàng + cọc. */
  grandTotal: number
  paid: number
  /** Còn nợ = khách phải trả − đã thu. */
  debt: number
  emptiesReceived: number
  containerDebtDelta: number
}

export type CreditStatus = 'NONE' | 'OK' | 'NOT_ALLOWED' | 'EXCEEDED'

export interface CreditEvaluation {
  status: CreditStatus
  /** Công nợ phát sinh thêm từ đơn này. */
  newDebt: number
  debtAfter: number
  limit: number
  /** Phần vượt hạn mức (0 nếu không vượt). */
  exceededBy: number
  /** Số tiền thu tối thiểu để không vượt hạn mức; `null` nếu có thu đủ cũng vẫn vượt. */
  minPaymentToFit: number | null
}

export type IssueCode =
  | 'NO_CUSTOMER'
  | 'NO_LINES'
  | 'INVALID_QUANTITY'
  | 'MISSING_SITUATION'
  | 'INSUFFICIENT_STOCK'
  | 'CONTAINER_NOT_ACCEPTED'
  | 'MISSING_SHIPPER'
  | 'OVERPAID'
  | 'MISSING_PAYMENT_METHOD'
  | 'CREDIT_NOT_ALLOWED'
  | 'CREDIT_EXCEEDED'

export interface OrderIssue {
  code: IssueCode
  message: string
  /** Khóa dòng liên quan (nếu có) để hiện lỗi đúng chỗ. */
  lineKey?: string
}

export interface OrderWarning {
  code: 'SITUATION_MISMATCH' | 'ALREADY_BORROWING'
  message: string
  lineKey: string
}

/* ------------------------------------------------------------------ */
/* Hợp đồng service (mock/live)                                       */
/* ------------------------------------------------------------------ */

/**
 * Yêu cầu tạo + hoàn thành đơn. KHÔNG gửi đơn giá hay thành tiền: backend tự áp giá (BR-08)
 * và tự tính tiền (BR-21), rồi chụp lại giá vào dòng đơn (BR-09).
 */
export interface SubmitOrderRequest {
  customerId: string
  deliveryMode: DeliveryMode
  /** Bắt buộc khi `deliveryMode = DELIVERY` (BR-16). */
  shipperId: string | null
  lines: readonly {
    productId: string
    quantity: number
    containerSituation: ContainerSituation | null
    /** Chỉ có nghĩa với V4. */
    customerContainer: CustomerContainerCondition | null
    note: string
  }[]
  /** Hình thức + số tiền thu ngay; để trống = ghi nợ toàn bộ. */
  payment: { methodCode: string; amount: number } | null
  /** Duyệt vượt hạn mức bởi ADMIN/MANAGER (BR-10). */
  creditApproval: { approverRole: 'ADMIN' | 'MANAGER'; note: string } | null
}

export interface OrderInvoiceLine {
  productName: string
  productCode: string
  quantity: number
  unitPrice: number
  priceSource: PriceSource
  situation: ContainerSituation | null
  goodsTotal: number
  deposit: number
}

/** Kết quả đơn đã hoàn thành. */
export interface SubmittedOrder {
  orderCode: string
  invoiceNumber: string
  status: 'HOAN_THANH'
  completedAt: string
  customer: { code: string; name: string; phone: string; group: CustomerGroup }
  sellerName: string
  shipperName: string | null
  deliveryMode: DeliveryMode
  lines: readonly OrderInvoiceLine[]
  goodsTotal: number
  depositTotal: number
  grandTotal: number
  paid: number
  debt: number
  paymentMethodLabel: string | null
  emptiesReceived: number
  containerDebtDelta: number
  /** `true` khi dữ liệu do mock tạo — hóa đơn không có giá trị thật. */
  isDemo: boolean
}

/** Vòng đời đơn: nháp → hoàn thành, hoặc hủy. Đơn mới tạo luôn là nháp. */
export const ORDER_STATUSES = ['NHAP', 'HOAN_THANH', 'HUY'] as const
/** Thanh toán chỉ có tiền mặt; chuyển khoản làm sau. */
export const PAYMENT_STATUSES = ['CHUA_THANH_TOAN', 'TRA_MOT_PHAN', 'DA_THANH_TOAN'] as const
/** Trạng thái vỏ của đơn, quản lý xác nhận bằng nút "Vỏ" sau khi giao. */
export const ORDER_SHELL_STATUSES = ['CHUA_XAC_NHAN', 'DA_THU', 'MUON_VO', 'THU_VO_MOI'] as const

/* ------------------------------------------------------------------ */
/* Tra cứu/quản lý đơn đã lập (danh sách, chi tiết, xác nhận, hủy).     */
/* Tách rõ với DraftLine/SubmitOrderRequest của luồng TẠO đơn ở trên.   */
/* ------------------------------------------------------------------ */

export type OrderStatus = (typeof ORDER_STATUSES)[number]
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number]
export type OrderShellStatus = (typeof ORDER_SHELL_STATUSES)[number]
export type FulfillmentType = 'GIAO_TAN_NOI' | 'TAI_CUA_HANG'
export type SortDirection = 'asc' | 'desc'

/** Loại bình theo kích cỡ: NHO = 12kg, LON = 45kg. */
export type ShellSize = 'NHO' | 'LON'

/** Tình trạng vỏ khi cửa hàng thu mua lại từ khách (bảng giá thu mua). */
export type ShellBuybackCondition = 'CUNG_HANG_MOI' | 'CUNG_HANG_CU' | 'KHAC_HANG'

/** 8 ô giá vỏ ở Cài đặt: giá bán vỏ cho khách và 3 mức giá thu mua, mỗi mức theo 2 loại bình. */
export interface ShellPricing {
  /** Tiền vỏ cộng sẵn vào đơn nháp, mỗi vỏ. */
  salePrice: Record<ShellSize, number>
  buyback: Record<ShellBuybackCondition, Record<ShellSize, number>>
}

/** Dòng hàng có vỏ: kích cỡ vỏ và tiền vỏ tính sẵn trên mỗi bình. */
export interface OrderLineShell {
  size: ShellSize
  chargePerUnit: number
}

export interface OrderLine {
  id: string
  productName: string
  categoryName: string
  quantity: number
  unitPrice: number
  priceSource: 'GIA_MAC_DINH' | 'GIA_THOA_THUAN'
  discountAmount: number
  lineAmount: number
  /** `null` với hàng không có vỏ. */
  shell: OrderLineShell | null
}

/** Một lần thu vỏ mới: khách dư vỏ và bán lại cho đại lý. */
export interface ShellBuyback {
  size: ShellSize
  condition: ShellBuybackCondition
  quantity: number
  /** Giá thu mua mỗi vỏ, chụp lại lúc xác nhận. */
  unitPrice: number
}

/** Kết quả quản lý xác nhận vỏ cho cả đơn. `null` ở đơn không có hàng kèm vỏ. */
export interface OrderShellState {
  status: OrderShellStatus
  /** Tổng số vỏ của đơn (số bình đầy có vỏ). */
  quantity: number
  confirmedAt: string | null
  confirmedBy: StaffRef | null
  /** Chỉ có khi `THU_VO_MOI`. */
  buybacks: readonly ShellBuyback[]
  /** Số vỏ mượn đã thu lại (chỉ dùng với `MUON_VO`). */
  returnedQuantity?: number
  note?: string
}

export type ShellAdjustmentKind = 'BO_TIEN_VO' | 'TRU_THU_MUA_VO'

/**
 * Khoản điều chỉnh tiền vỏ sinh ra khi quản lý xác nhận vỏ. `amount` là số âm (giảm tiền đơn).
 * Tổng đơn = tiền hàng + tiền vỏ tính sẵn + tổng các khoản điều chỉnh.
 */
export interface ShellAdjustment {
  id: string
  kind: ShellAdjustmentKind
  amount: number
  /** Số vỏ liên quan. */
  quantity: number
  size: ShellSize | null
  condition: ShellBuybackCondition | null
  at: string
  by: StaffRef
}

export interface OrderPayment {
  id: string
  paidAt: string
  amount: number
  /** Chỉ có tiền mặt. Chuyển khoản làm sau. */
  method: string
  receivedBy: StaffRef
  note?: string
}

export type OrderEventType = 'TAO_DON' | 'PHAN_CONG_GIAO' | 'XAC_NHAN_VO' | 'THANH_TOAN' | 'HOAN_THANH' | 'HUY'

export interface OrderEvent {
  id: string
  type: OrderEventType
  at: string
  actor: StaffRef
  description: string
}

export interface OrderInvoiceRef {
  id: string
  number: string
  issuedAt: string
}

export interface OrderCancellation {
  reason: string
  cancelledAt: string
  cancelledBy: StaffRef
  cancelledFrom: 'NHAP' | 'HOAN_THANH'
}

/** Danh tính tối thiểu dùng ở service danh sách/chi tiết đơn. */
export interface OrderViewer {
  id: string
  roles: readonly string[]
}

export interface OrderSummary {
  id: string
  code: string
  createdAt: string
  customer: CustomerRef
  itemsSummary: string
  /** `null` khi đơn không có hàng kèm vỏ. */
  shellStatus: OrderShellStatus | null
  /** Số vỏ của đơn; 0 khi không có vỏ. */
  shellQuantity: number
  /** Số vỏ khách còn nợ; 0 khi không mượn vỏ. */
  shellOutstanding?: number
  totalAmount: number
  paidAmount: number
  /** Chỉ phát sinh sau khi quản lý xác nhận tiền; trước đó luôn 0. */
  debtAmount: number
  /** Người lập đơn (chủ cửa hàng hoặc quản lý). */
  seller: StaffRef
  shipper: StaffRef | null
  fulfillment: FulfillmentType
  status: OrderStatus
  paymentStatus: PaymentStatus | null
  /** `null` = quản lý chưa xác nhận tiền. */
  paymentConfirmedAt: string | null
}

export interface OrderDetail extends OrderSummary {
  customerAddress: string
  deliveryAddress: string | null
  note?: string
  lines: readonly OrderLine[]
  subtotalAmount: number
  goodsAmount: number
  discountAmount: number
  /** Tiền vỏ cộng sẵn vào đơn nháp (số vỏ × giá vỏ bán). Ghi chú "(nếu có)" trên hóa đơn. */
  shellChargeAmount: number
  shell: OrderShellState | null
  shellAdjustments: readonly ShellAdjustment[]
  payments: readonly OrderPayment[]
  debtDueDate: string | null
  debtPeriodDays: number | null
  invoice: OrderInvoiceRef | null
  cancellation: OrderCancellation | null
  events: readonly OrderEvent[]
}

export type OrderSortField = 'createdAt' | 'code' | 'customer' | 'totalAmount' | 'paidAmount' | 'debtAmount'

export interface OrderListQuery {
  q: string
  dateFrom: string
  dateTo: string
  sellerId: string
  shipperId: string
  status: OrderStatus | ''
  paymentStatus: PaymentStatus | ''
  /** Bộ lọc theo vỏ ở đầu Danh sách đơn. */
  shellStatus: OrderShellStatus | ''
  sortBy: OrderSortField
  sortDir: SortDirection
  page: number
  pageSize: number
}

export interface OrderFilterOptions {
  sellers: readonly StaffRef[]
  shippers: readonly StaffRef[]
}

export interface PageResult<T> {
  items: readonly T[]
  total: number
  page: number
  pageSize: number
}

export interface CancelOrderInput {
  reason: string
}

/** Quản lý xác nhận vỏ trên từng đơn (nút "Vỏ"). */
export type ConfirmShellInput =
  | { status: 'DA_THU'; note?: string }
  | { status: 'MUON_VO'; note?: string }
  | { status: 'THU_VO_MOI'; buybacks: readonly { size: ShellSize; condition: ShellBuybackCondition; quantity: number }[]; note?: string }

/** Quản lý xác nhận tiền: số tiền nhân viên giao hàng mang về (0 = khách chưa đưa). Chỉ tiền mặt. */
export interface ConfirmPaymentInput {
  amount: number
  note?: string
}

/** Gán người giao cho đơn; `null` = bỏ gán. Người giao không có tài khoản, chỉ là tên trong danh sách. */
export interface AssignShipperInput {
  shipperId: string | null
}