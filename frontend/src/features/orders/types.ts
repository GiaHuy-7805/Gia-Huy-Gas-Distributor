import type { CustomerGroup, CustomerRef, StaffRef } from '../../shared/types/directory'

export type { CustomerGroup, CustomerRef, StaffRef }

/**
 * Kiểu dữ liệu của module Đơn hàng. Nguồn nghiệp vụ: `01_BUSINESS_RULES_LOCKED.md` (quy trình đã chốt).
 *
 * LƯU Ý: backend CHƯA có API đơn hàng. Các interface dưới đây là HỢP ĐỒNG ĐỀ XUẤT phía frontend,
 * cần đối chiếu với backend khi API xuất hiện. Số tiền là VND số nguyên.
 *
 * Quy trình mới: tạo đơn NHÁP (chỉ gas + tiền vỏ bán tính sẵn) → quản lý xác nhận vỏ và tiền (hai việc độc lập)
 * ở Danh sách đơn → hoàn thành, hóa đơn tạm tính thành hóa đơn chính thức. Không còn tình huống vỏ V1–V4.
 */

/**
 * Loại hàng theo BR-01. Quy ước kích cỡ: GAS_LON = bình 45kg (lớn), GAS_NHO = bình 12kg (nhỏ).
 */
export type ProductCategory = 'GAS_LON' | 'GAS_NHO' | 'GAO' | 'NUOC' | 'BEP_GAS' | 'LINH_KIEN_BEP'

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
  /** Khách chưa có lịch sử mua. Chỉ để hiển thị; không còn quyết định cách tính vỏ. */
  isNew: boolean
  /** Thông tin tham khảo. Tạo đơn nháp KHÔNG kiểm tra hạn mức nợ và không phát sinh công nợ. */
  allowCredit: boolean
  creditLimit: number
  /** Chế độ nợ (TUNG_DON mặc định hoặc THEO_KY do ADMIN bật cho LE/QUAN). */
  debtMode?: 'TUNG_DON' | 'THEO_KY'
  /** Ngưỡng số đơn nợ đồng thời (bắt đầu từ 1, +1 sau mỗi 2 lần trả đủ đúng hạn liên tiếp). */
  concurrentDebtThreshold?: number
  /** Số lần trả đủ, đúng hạn liên tiếp hiện tại. */
  consecutiveFullOntimePayments?: number
  /** Tổng nợ hiện tại (VND). */
  currentDebt: number
  /** Số vỏ đang mượn. */
  borrowedContainers: number
  /** Tiền cọc vỏ cũ đang giữ (dữ liệu cũ, chỉ xem). Đơn mới không tạo cọc. */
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

/* ------------------------------------------------------------------ */
/* Người giao hàng: danh sách tên, KHÔNG phải tài khoản/vai trò.        */
/* ------------------------------------------------------------------ */

export const DELIVERY_PERSON_STATUSES = ['DANG_LAM', 'DA_NGHI'] as const
export type DeliveryPersonStatus = (typeof DELIVERY_PERSON_STATUSES)[number]

/**
 * Một người giao hàng trong danh sách của cửa hàng. Không có username, mật khẩu, vai trò, quyền hay phiên đăng nhập:
 * người giao mang đơn đi giao rồi báo lại, ADMIN/MANAGER nhập xác nhận vào hệ thống.
 */
export interface DeliveryPerson {
  id: string
  fullName: string
  status: DeliveryPersonStatus
  phone?: string
}

/** Ảnh chụp người giao lưu trên đơn: lịch sử đơn vẫn giữ tên kể cả khi người đó ngừng hoạt động. */
export interface DeliveryPersonRef {
  id: string
  fullName: string
}

export interface DeliveryPersonInput {
  fullName: string
  phone?: string
}

/** Cấu hình lấy từ Cài đặt, không cứng trong giao diện. */
export interface OrderConfig {
  shellPricing: ShellPricing
  /** Hạn mức nợ chung (VND), mặc định 1.000.000đ. */
  defaultDebtLimit?: number
  /** Số ngày nhắc nợ trước hạn, mặc định 3 ngày. */
  debtReminderDays?: number
}

/** Một dòng đang soạn trong giao diện (dữ liệu form, chưa lưu). */
export interface DraftLine {
  /** Khóa cục bộ cho React, không gửi lên backend. */
  key: string
  product: Product
  quantity: number
  /** Ô "Vỏ kèm theo": số vỏ bán kèm dòng gas. */
  shellCount?: number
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

export interface LinePreview {
  key: string
  price: AppliedPrice
  goodsTotal: number
  /** Kích cỡ vỏ; `null` với hàng không có vỏ. */
  shellSize: ShellSize | null
  /** Tiền vỏ cộng sẵn = số lượng × giá vỏ bán theo cỡ. 0 với hàng không có vỏ. */
  shellCharge: number
  /** Số bình đầy sẽ xuất kho khi hoàn thành đơn. */
  stockOut: number
}

export interface OrderPreview {
  lines: readonly LinePreview[]
  /** Tiền hàng (gas và hàng khác). */
  goodsTotal: number
  /** Tổng tiền vỏ cộng sẵn, ghi chú "Tiền vỏ (nếu có)" trên hóa đơn. */
  shellChargeTotal: number
  /** Số vỏ có trong đơn. */
  shellQuantity: number
  /** Tổng tạm tính = tiền hàng + tiền vỏ cộng sẵn. */
  grandTotal: number
}

export type IssueCode = 'NO_CUSTOMER' | 'NO_LINES' | 'INVALID_QUANTITY' | 'INSUFFICIENT_STOCK'

export interface OrderIssue {
  code: IssueCode
  message: string
  /** Khóa dòng liên quan (nếu có) để hiện lỗi đúng chỗ. */
  lineKey?: string
}

/* ------------------------------------------------------------------ */
/* Hợp đồng service (mock/live)                                       */
/* ------------------------------------------------------------------ */

/**
 * Yêu cầu tạo ĐƠN NHÁP. Chỉ gồm khách, hàng/số lượng, hình thức nhận hàng và ghi chú.
 * KHÔNG có người giao (quản lý gán ở Danh sách đơn), KHÔNG có thanh toán, tình huống vỏ hay duyệt hạn mức.
 * Cũng KHÔNG gửi đơn giá hay thành tiền: backend tự áp giá (BR-08) và chụp lại giá vào dòng đơn (BR-09).
 */
export interface CreateDraftOrderRequest {
  customerId: string
  deliveryMode: DeliveryMode
  /** `shellCount`: số "Vỏ kèm theo". Bỏ trống = tính vỏ cho mọi bình (hành vi cũ, chỉ dữ liệu mẫu/module khác còn dùng). */
  lines: readonly { productId: string; quantity: number; shellCount?: number }[]
  note: string
  /** Bắt buộc khi giao tận nơi. */
  shipperId?: string | null
}

/** Vòng đời đơn: nháp → hoàn thành, hoặc hủy. Đơn mới tạo luôn là nháp. */
export const ORDER_STATUSES = ['NHAP', 'HOAN_THANH', 'HUY'] as const
/** Thanh toán chỉ có tiền mặt; chuyển khoản làm sau. */
export const PAYMENT_STATUSES = ['CHUA_THANH_TOAN', 'TRA_MOT_PHAN', 'DA_THANH_TOAN'] as const
/**
 * Trạng thái vỏ của đơn, quản lý xác nhận bằng nút "Vỏ" sau khi giao. Là bản TÓM TẮT theo thứ tự ưu tiên:
 * có vỏ mượn → MUON_VO; không mượn nhưng có vỏ đổi → DA_THU; còn lại (giữ tiền vỏ, mặc định) → MUA_VO.
 * Chi tiết số lượng từng loại nằm ở `OrderShellState.allocations`. Vỏ dư khách bán lại ghi riêng ở `buybacks`.
 */
export const ORDER_SHELL_STATUSES = ['CHUA_XAC_NHAN', 'MUA_VO', 'DA_THU', 'MUON_VO'] as const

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
  /** Số vỏ bán kèm; bỏ trống = bằng số bình (dữ liệu cũ). */
  soldQuantity?: number
}

export interface OrderLine {
  id: string
  productId?: string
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

/** Vỏ dư khách bán lại cho đại lý. Ghi riêng (tình trạng, số lượng), không phụ thuộc số bình đặt. */
export interface ShellBuyback {
  /** Phải là loại bình có trong đơn (đơn 12kg chỉ thu vỏ 12kg, 45kg chỉ thu vỏ 45kg). */
  size: ShellSize
  condition: ShellBuybackCondition
  quantity: number
  /** Giá thu mua mỗi vỏ, chụp lại lúc xác nhận. */
  unitPrice: number
}

/**
 * Chia số bình đặt của MỘT loại bình: mua vỏ (giữ tiền vỏ) + đổi vỏ (bỏ tiền vỏ) + mượn vỏ (bỏ tiền vỏ, ghi nợ vỏ,
 * chỉ khách quán) phải bằng đúng số bình loại đó trong đơn.
 */
export interface ShellAllocation {
  /** Có khi xác nhận riêng từng dòng. */
  lineId?: string
  size: ShellSize
  buy: number
  exchange: number
  borrow: number
}

/** Kết quả quản lý xác nhận vỏ cho cả đơn. `null` ở đơn không có hàng kèm vỏ. */
export interface OrderShellState {
  status: OrderShellStatus
  /** Tổng số vỏ của đơn (số bình đầy có vỏ). */
  quantity: number
  confirmedAt: string | null
  confirmedBy: StaffRef | null
  /** Chia số lượng theo từng loại bình trong đơn. Rỗng khi chưa xác nhận. */
  allocations: readonly ShellAllocation[]
  /** Số vỏ khách mượn (nợ vỏ, không nợ tiền vỏ). */
  borrowedQuantity: number
  /** Vỏ dư khách bán lại. Có thể có kèm bất kỳ trạng thái nào ở trên. */
  buybacks: readonly ShellBuyback[]
  /** Số vỏ mượn đã thu lại (chỉ dùng khi có vỏ mượn). */
  returnedQuantity?: number
  note?: string
}

export type ShellAdjustmentKind = 'BO_TIEN_VO' | 'TRU_THU_MUA_VO' | 'THEM_TIEN_VO'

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

export type OrderEventType = 'TAO_DON' | 'PHAN_CONG_GIAO' | 'XAC_NHAN_VO' | 'SUA_DON' | 'THANH_TOAN' | 'TRA_TIEN_KHACH' | 'HOAN_THANH' | 'HUY'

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
  cancelledFrom: 'NHAP'
}

/** Danh tính tối thiểu dùng ở service danh sách/chi tiết đơn. */
export interface OrderViewer {
  id: string
  roles: readonly string[]
}

export interface InvoiceRevision {
  revision: number
  at: string
  by: StaffRef
  totalAmount: number
  lines: readonly OrderLine[]
}

export interface OrderSummary {
  supplementOf?: { orderId: string; invoiceNumber: string }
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
  /** Tổng khách phải trả, không âm. Tiền thu mua vỏ lớn hơn số phải trả làm tổng về 0 và phát sinh `storePayoutAmount`. */
  totalAmount: number
  paidAmount: number
  /** Chỉ phát sinh sau khi quản lý xác nhận tiền; trước đó luôn 0. */
  debtAmount: number
  /**
   * Tiền cửa hàng trả lại khách khi tiền thu mua vỏ lớn hơn số khách phải trả (không phải payment âm, không phải công nợ,
   * không phải tiền cọc). 0 khi không có. Quản lý xác nhận đã trả (`storePayoutConfirmedAt`) thì mới hoàn thành được đơn.
   */
  storePayoutAmount: number
  storePayoutConfirmedAt: string | null
  /** Người lập đơn (chủ cửa hàng hoặc quản lý). */
  seller: StaffRef
  /** Ảnh chụp người giao được gán (không phải tài khoản). `null` = chưa gán / khách nhận tại quầy. */
  shipper: DeliveryPersonRef | null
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
  /** Bản ghi xác nhận đã trả tiền cho khách. `confirmedAmount` phải khớp `storePayoutAmount` hiện tại, nếu lệch thì xác nhận bị xóa. */
  storePayout: { confirmedAmount: number; confirmedAt: string; confirmedBy: StaffRef } | null
  payments: readonly OrderPayment[]
  debtDueDate: string | null
  debtPeriodDays: number | null
  /** `true` khi quản lý tự chọn `debtDueDate` trong hộp Xác nhận. */
  debtDueDateChosen?: boolean
  /** Số hóa đơn duy nhất `YYYYMMDD-001`, sinh khi tạo đơn và giữ nguyên. */
  invoiceNumber: string
  revisions: readonly InvoiceRevision[]
  /** Đơn giao bù phần thiếu hàng của đơn gốc. */
  supplementOf?: { orderId: string; invoiceNumber: string }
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
  /** Mọi người giao trong danh sách, kể cả người đã ngừng hoạt động (còn xuất hiện trong lịch sử đơn). */
  shippers: readonly DeliveryPerson[]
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

/**
 * Quản lý xác nhận vỏ trên từng đơn (nút "Vỏ"). `allocations` phải đủ từng loại bình có trong đơn với
 * mua + đổi + mượn = số bình đặt; mặc định tất cả là "mua vỏ". `buybacks` là vỏ dư khách bán lại, không giới hạn số lượng.
 */
export interface ConfirmShellInput {
  allocations: readonly { lineId?: string; size: ShellSize; buy: number; exchange: number; borrow: number }[]
  buybacks: readonly { size: ShellSize; condition: ShellBuybackCondition; quantity: number }[]
  note?: string
}

/** Quản lý xác nhận tiền: số tiền nhân viên giao hàng mang về (0 = khách chưa đưa). Chỉ tiền mặt. */
export interface ConfirmPaymentInput {
  amount: number
  note?: string
}

/** Gán người giao cho đơn; `null` = bỏ gán. Người giao không có tài khoản, chỉ là tên trong danh sách. */
export interface AssignShipperInput {
  shipperId: string | null
}
/** Một lần bấm "Xác nhận": vỏ, tiền, hạn nợ và hoàn thành đơn. */
export interface ConfirmOrderInput {
  /** `null` khi đơn không có vỏ hoặc vỏ đã xác nhận trước đó. */
  shell: ConfirmShellInput | null
  /** Tiền mặt khách trả. `null` khi tiền đã xác nhận trước đó. */
  amount: number | null
  /** `yyyy-MM-dd`; bắt buộc khi còn nợ. */
  debtDueDate: string | null
  /** Đồng ý giảm số lượng theo tồn, phần thiếu thành đơn bổ sung. */
  approveShortage: boolean
  /** Lý do duyệt giảm số lượng khi thiếu hàng (khớp ràng buộc DB `quantity_adjustment_reason`). */
  shortageReason?: string
  /** Đã trả lại khách tiền thu mua vỏ (khi có). */
  payoutConfirmed: boolean
}
