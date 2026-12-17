import type { StatusCode } from '../../shared/ui'

/** Nhóm khách theo BR-06. */
export type CustomerGroup = 'LE' | 'QUAN'


/* ------------------------------------------------------------------ */
/* Hồ sơ khách hàng, công nợ, vỏ và giá thỏa thuận (UC-05, BR-05…BR-25) */
/* ------------------------------------------------------------------ */

export type CustomerStatus = 'HOAT_DONG' | 'NGUNG'

export interface CreditTerms {
  allowCredit: boolean
  creditLimit: number
  /** LE: kỳ thu nợ; QUAN không dùng trường này. */
  collectionPeriodDays: number | null
  /** QUAN: hạn thanh toán theo từng đơn; LE không dùng trường này. */
  paymentDueDays: number | null
}

export type ShellDeclarationStatus = 'KHONG_CO' | 'CO_MANG_THEO' | 'CO_CHUA_MANG'
export type ShellCondition = 'DUNG_DUOC' | 'KHONG_DAT'

export interface ShellDeclaration {
  status: ShellDeclarationStatus
  quantity: number
  condition: ShellCondition | null
  /** Xác nhận nhân viên đã kiểm tra trực tiếp vỏ khách mang theo. */
  inspected: boolean
  note: string
}

export interface ProductRef {
  id: string
  name: string
  unit: string
  defaultPrice: number
}

export type AgreedPriceMode = 'GIA_CO_DINH' | 'GIAM_THEO_DON_VI'
export type AgreedPriceState = 'HIEU_LUC' | 'CHUA_HIEU_LUC' | 'HET_HAN'

export interface AgreedPriceInput {
  productId: string
  mode: AgreedPriceMode
  value: number
  note: string
  startDate: string
  endDate: string | null
}

export interface AgreedPrice extends AgreedPriceInput {
  id: string
  productName: string
  unit: string
  defaultPrice: number
  createdAt: string
  createdBy: string
}

export interface CustomerInput {
  name: string
  contactPerson: string
  phone: string
  address: string
  note: string
  group: CustomerGroup
  credit: CreditTerms
}

/** Payload khi tạo mới: khai báo vỏ và giá thỏa thuận đi cùng hồ sơ. */
export interface CustomerCreateInput extends CustomerInput {
  shell: ShellDeclaration
  agreedPrices: readonly AgreedPriceInput[]
}

export interface CustomerOrderLine {
  productName: string
  quantity: number
  unitPrice: number
}

export interface CustomerOrder {
  id: string
  code: string
  createdAt: string
  status: OrderStatus
  shellCase: ShellCase | null
  deliveryType: 'TAI_CUA_HANG' | 'GIAO_TAN_NOI'
  lines: readonly CustomerOrderLine[]
  deposit: number
  total: number
  paid: number
  debt: number
}

export interface DebtItem {
  id: string
  orderCode: string
  orderDate: string
  dueDate: string
  amount: number
  paid: number
  remaining: number
}

export interface PaymentItem {
  id: string
  paidAt: string
  amount: number
  method: string
  appliedTo: string
  receivedBy: string
}

export interface ShellDebtItem {
  id: string
  orderCode: string
  productName: string
  quantity: number
  since: string
  /** Có thể có trạng thái tùy chỉnh do danh mục quản lý vỏ bổ sung. */
  status: string
  recoveredAt: string | null
}

export interface DepositItem {
  id: string
  containerLabel: string
  quantity: number
  amount: number
  paidAt: string
  status: 'DANG_GIU' | 'DA_HOAN'
  refundedAt: string | null
}

export interface CustomerListQuery {
  q: string
  group: CustomerGroup | 'ALL'
  status: CustomerStatus | 'ALL'
  hasDebt: boolean
  overdue: boolean
  borrowingShell: boolean
  page: number
  pageSize: number
}

export interface CustomerSummary {
  id: string
  code: string
  name: string
  group: CustomerGroup
  phone: string
  status: CustomerStatus
  credit: CreditTerms
  totalDebt: number
  overdueDebt: number
  shellBorrowedCount: number
  depositHeld: number
  isDemo: boolean
}

export interface CustomerDetail extends CustomerSummary {
  contactPerson: string
  address: string
  note: string
  createdAt: string
  updatedAt: string
  shellDeclaration: ShellDeclaration | null
  orders: readonly CustomerOrder[]
  debts: readonly DebtItem[]
  payments: readonly PaymentItem[]
  shellDebts: readonly ShellDebtItem[]
  deposits: readonly DepositItem[]
  agreedPrices: AgreedPrice[]
}

/** Tình huống vỏ khi bán gas theo BR-02/BR-05/BR-05b. */
export type ShellCase = 'V1' | 'V2' | 'V3' | 'V4'

/** Vòng đời đơn rút gọn theo BR-15. Giao hàng KHÔNG phải trạng thái đơn. */
export type OrderStatus = 'MOI' | 'HOAN_THANH' | 'HUY'

export type PaymentStatus = 'DA_TRA' | 'TRA_MOT_PHAN' | 'GHI_NO'

export type Fulfillment = 'TAI_QUAY' | 'GIAO_TAN_NOI'

/** Loại hàng theo BR-01. Chỉ Gas có vỏ thu hồi (BR-02). */
export type ProductCategory = 'GAS_LON' | 'GAS_NHO' | 'GAO' | 'NUOC'

/** Giá thỏa thuận còn hiệu lực được ưu tiên hơn giá mặc định (BR-08). */
export type PriceSource = 'MAC_DINH' | 'THOA_THUAN'

export interface SaleCustomer {
  code: string
  name: string
  group: CustomerGroup
  /** Có thể trống: khách không để lại số điện thoại. */
  phone: string | null
}

/**
 * Một dòng hàng của đơn. `unitPrice` là giá đã chụp lại lúc tạo đơn (BR-09),
 * `lineTotal` do backend tính (BR-21); frontend chỉ hiển thị.
 */
export interface SaleLine {
  id: string
  category: ProductCategory
  productName: string
  unit: string
  quantity: number
  unitPrice: number
  priceSource: PriceSource
  lineTotal: number
  /** Chỉ có với sản phẩm có vỏ (gas); `null` với gạo, nước. */
  shellCase: ShellCase | null
}

/**
 * Một đơn trong ngày. Quan hệ tiền (backend đảm bảo, frontend không tính lại):
 * `goodsTotal` = tổng `lineTotal`, KHÔNG gồm cọc vỏ;
 * `depositAmount` là khoản phải hoàn cho khách, không phải doanh thu (BR-05b);
 * `paidAmount + debtAmount` = `goodsTotal + depositAmount` với đơn chưa hủy.
 */
export interface SaleOrder {
  code: string
  /** ISO-8601 có múi giờ; hiển thị theo giờ Việt Nam. */
  orderedAt: string
  status: OrderStatus
  customer: SaleCustomer
  fulfillment: Fulfillment
  /** Bắt buộc với đơn giao tận nơi (BR-16); `null` với đơn tại quầy. */
  shipperName: string | null
  sellerName: string
  lines: readonly SaleLine[]
  goodsTotal: number
  depositAmount: number
  paidAmount: number
  debtAmount: number
  /** `null` với đơn đã hủy. */
  paymentStatus: PaymentStatus | null
}

export interface QuantityByUnit {
  label: string
  unit: string
  quantity: number
}

/** Tổng hợp cả ngày do backend tính (không gồm đơn đã hủy). Không phụ thuộc bộ lọc trên bảng. */
export interface DailySalesSummary {
  customerCount: number
  orderCount: number
  /** Số bình gas bán ra (gas lớn + gas nhỏ). */
  gasQuantity: number
  otherQuantities: readonly QuantityByUnit[]
  paidAmount: number
  debtAmount: number
  /** Phần cọc vỏ nằm trong đơn (phải hoàn, không phải doanh thu). */
  depositAmount: number
  cancelledOrderCount: number
}

export interface DailySalesReport {
  /** `YYYY-MM-DD` theo giờ Việt Nam. */
  date: string
  orders: readonly SaleOrder[]
  summary: DailySalesSummary
}

/** Mã trạng thái của StatusBadge tương ứng. */
export const SHELL_CASE_STATUS: Record<ShellCase, StatusCode> = { V1: 'V1', V2: 'V2', V3: 'V3', V4: 'V4' }

export const SHELL_CASE_DESCRIPTIONS: Record<ShellCase, string> = {
  V1: 'V1 · Khách cũ đổi vỏ: trả vỏ rỗng, nhận bình đầy',
  V2: 'V2 · Khách cũ mượn vỏ: ghi nhận nợ 1 vỏ',
  V3: 'V3 · Khách mới chưa có vỏ: thu thêm cọc vỏ',
  V4: 'V4 · Khách mới đã có vỏ dùng được: nhận vỏ, không thu cọc',
}

export const FULFILLMENT_LABELS: Record<Fulfillment, string> = {
  TAI_QUAY: 'Tại quầy',
  GIAO_TAN_NOI: 'Giao tận nơi',
}

export const ORDER_STATUS_CODES: readonly OrderStatus[] = ['MOI', 'HOAN_THANH', 'HUY']

export const CUSTOMER_GROUPS: readonly CustomerGroup[] = ['LE', 'QUAN']
