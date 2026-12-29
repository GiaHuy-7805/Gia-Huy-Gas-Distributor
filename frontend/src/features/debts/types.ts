export type CustomerGroup = 'LE' | 'QUAN' | 'VANG_LAI'

export type ReceivableKind = 'PERIOD' | 'ORDER'

export type ReceivableStatus = 'CHUA_DEN_HAN' | 'DEN_HAN' | 'QUA_HAN' | 'DA_THANH_TOAN'
export type ReceivableStatusFilter = ReceivableStatus | 'ALL' | 'ATTENTION'

export interface ReceivableOrder {
  orderId: string
  orderCode: string
  orderDate: string
  amount: number
  remaining: number
  deliveryType: 'TAI_CUA_HANG' | 'GIAO_TAN_NOI'
  shipperName: string | null
}

export interface ReceivablePayment {
  id: string
  orderCode: string
  isDebtCollection: boolean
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
  label: string
  periodStart: string | null
  earliestOrderDate: string
  dueDate: string
  orderCount: number
  totalAmount: number
  paidAmount: number
  remaining: number
  status: ReceivableStatus
  isDemo: boolean
}

export interface ReceivableDetail extends ReceivableSummary {
  termDays: number | null
  orders: ReceivableOrder[]
  payments: ReceivablePayment[]
}

export interface ReceivableQuery {
  q: string
  group: CustomerGroup | 'ALL'
  status: ReceivableStatusFilter
  dueFrom: string | null
  dueTo: string | null
  page: number
  pageSize: number
}

export interface DebtSummaryQuery {
  group: CustomerGroup | 'ALL'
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
  paidAt: string
  note: string
  idempotencyKey: string
}
