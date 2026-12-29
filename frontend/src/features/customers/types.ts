export type CustomerGroup = 'LE' | 'QUAN' | 'VANG_LAI'

export type DebtMode = 'TUNG_DON' | 'THEO_KY'

export type CustomerStatus = 'HOAT_DONG' | 'NGUNG'

export interface CreditTerms {
  allowCredit: boolean
  creditLimit: number
  debtMode?: DebtMode
  collectionPeriodDays: number | null
  paymentDueDays: number | null
}

export type ShellDeclarationStatus = 'KHONG_CO' | 'CO_MANG_THEO' | 'CO_CHUA_MANG'
export type ShellCondition = 'DUNG_DUOC' | 'KHONG_DAT'

export interface ShellDeclaration {
  status: ShellDeclarationStatus
  quantity: number
  condition: ShellCondition | null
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

export interface CustomerCreateInput extends CustomerInput {
  shell: ShellDeclaration
  agreedPrices: readonly AgreedPriceInput[]
}

export interface CustomerOrderLine {
  productName: string
  quantity: number
  unitPrice: number
}

export type CustomerOrderShellStatus = 'CHUA_XAC_NHAN' | 'MUA_VO' | 'DA_THU' | 'MUON_VO'

export interface CustomerOrder {
  id: string
  code: string
  createdAt: string
  status: OrderStatus
  shellStatus: CustomerOrderShellStatus | null
  deliveryType: 'TAI_CUA_HANG' | 'GIAO_TAN_NOI'
  lines: readonly CustomerOrderLine[]
  shellAmount: number
  total: number
  paid: number
  debt: number
}

export interface DebtItem {
  id: string
  label: string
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
  borrowedQuantity: number
  returnedQuantity: number
  outstandingQuantity: number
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

export type OrderStatus = 'NHAP' | 'HOAN_THANH' | 'HUY'

export const CUSTOMER_GROUPS: readonly CustomerGroup[] = ['LE', 'QUAN', 'VANG_LAI']
