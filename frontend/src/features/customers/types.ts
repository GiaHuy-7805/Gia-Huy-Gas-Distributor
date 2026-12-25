/** Nhóm khách theo Business rules v2: LE, QUAN, VANG_LAI. */
export type CustomerGroup = 'LE' | 'QUAN' | 'VANG_LAI'

/** Hai chế độ công nợ: theo từng đơn (mặc định) hoặc gom theo kỳ tháng dương lịch (ADMIN bật cho LE/QUAN). */
export type DebtMode = 'TUNG_DON' | 'THEO_KY'


/* ------------------------------------------------------------------ */
/* Hồ sơ khách hàng, công nợ, vỏ và giá thỏa thuận (UC-05, BR-05…BR-25) */
/* ------------------------------------------------------------------ */

export type CustomerStatus = 'HOAT_DONG' | 'NGUNG'

export interface CreditTerms {
  allowCredit: boolean
  creditLimit: number
  /** Chế độ công nợ (mặc định TUNG_DON; VANG_LAI luôn TUNG_DON và không được nợ). */
  debtMode?: DebtMode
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

/** Trạng thái vỏ của đơn do quản lý xác nhận bằng nút "Vỏ" (nguồn: đơn hàng). `MUA_VO` = giữ tiền vỏ (mặc định). */
export type CustomerOrderShellStatus = 'CHUA_XAC_NHAN' | 'MUA_VO' | 'DA_THU' | 'MUON_VO'

/** Một đơn của khách, đọc từ đơn hàng thật (kho đơn chuẩn). Số tiền là VND nguyên. */
export interface CustomerOrder {
  id: string
  code: string
  createdAt: string
  status: OrderStatus
  /** `null` khi đơn không có hàng kèm vỏ. */
  shellStatus: CustomerOrderShellStatus | null
  deliveryType: 'TAI_CUA_HANG' | 'GIAO_TAN_NOI'
  lines: readonly CustomerOrderLine[]
  /** Tiền vỏ ròng của đơn = tiền vỏ cộng sẵn + điều chỉnh khi xác nhận vỏ (có thể âm khi cửa hàng thu mua vỏ). */
  shellAmount: number
  total: number
  paid: number
  debt: number
}

export interface DebtItem {
  id: string
  /** Nhãn khoản nợ giống trang Công nợ: `Đơn <mã>` (khách quán) hoặc `Kỳ dd/mm – dd/mm` (khách lẻ). */
  label: string
  /** Mã các đơn thuộc khoản nợ, ngăn cách bằng dấu phẩy. */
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

/** Vỏ khách mượn trên một đơn (nợ vỏ, không nợ tiền vỏ). Còn nợ = đã mượn trừ đã trả. */
export interface ShellDebtItem {
  id: string
  orderCode: string
  productName: string
  borrowedQuantity: number
  returnedQuantity: number
  outstandingQuantity: number
  /** Ngày quản lý xác nhận mượn vỏ, `yyyy-MM-dd`. */
  since: string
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
  debtMode?: DebtMode
  concurrentDebtThreshold?: number
  consecutiveFullOntimePayments?: number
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

/** Vòng đời đơn theo quy trình đã chốt: nháp → hoàn thành, hoặc hủy. */
export type OrderStatus = 'NHAP' | 'HOAN_THANH' | 'HUY'

export const CUSTOMER_GROUPS: readonly CustomerGroup[] = ['LE', 'QUAN', 'VANG_LAI']
