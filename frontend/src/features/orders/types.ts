import type { CustomerGroup, CustomerRef, StaffRef } from '../../shared/types/directory'

export type { CustomerGroup, CustomerRef, StaffRef }

export type ProductCategory = 'GAS_LON' | 'GAS_NHO' | 'GAO' | 'NUOC' | 'BEP_GAS' | 'LINH_KIEN_BEP'

export type DeliveryMode = 'PICKUP' | 'DELIVERY'

export type PriceSource = 'NEGOTIATED' | 'DEFAULT'

export interface NegotiatedPrice {
  productId: string
  price: number
  validFrom: string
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
  isNew: boolean
  allowCredit: boolean
  creditLimit: number
  debtMode?: 'TUNG_DON' | 'THEO_KY'
  concurrentDebtThreshold?: number
  consecutiveFullOntimePayments?: number
  currentDebt: number
  borrowedContainers: number
  depositHeld: number
  debtPeriodDays?: number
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
  defaultPrice: number
  hasContainer: boolean
  stockFull: number
  stockEmpty: number | null
}

export const DELIVERY_PERSON_STATUSES = ['DANG_LAM', 'DA_NGHI'] as const
export type DeliveryPersonStatus = (typeof DELIVERY_PERSON_STATUSES)[number]

export interface DeliveryPerson {
  id: string
  fullName: string
  status: DeliveryPersonStatus
  phone?: string
}

export interface DeliveryPersonRef {
  id: string
  fullName: string
}

export interface DeliveryPersonInput {
  fullName: string
  phone?: string
}

export interface OrderConfig {
  shellPricing: ShellPricing
  defaultDebtLimit?: number
  debtReminderDays?: number
}

export interface DraftLine {
  key: string
  product: Product
  quantity: number
  shellCount?: number
}

export interface AppliedPrice {
  unitPrice: number
  source: PriceSource
  validTo: string | null
  validFrom: string | null
  note?: string
  negotiatedSkipped?: 'EXPIRED' | 'NOT_STARTED'
}

export interface LinePreview {
  key: string
  price: AppliedPrice
  goodsTotal: number
  shellSize: ShellSize | null
  shellCharge: number
  stockOut: number
}

export interface OrderPreview {
  lines: readonly LinePreview[]
  goodsTotal: number
  shellChargeTotal: number
  shellQuantity: number
  grandTotal: number
}

export type IssueCode = 'NO_CUSTOMER' | 'NO_LINES' | 'INVALID_QUANTITY' | 'INSUFFICIENT_STOCK'

export interface OrderIssue {
  code: IssueCode
  message: string
  lineKey?: string
}

export interface CreateDraftOrderRequest {
  customerId: string
  deliveryMode: DeliveryMode
  lines: readonly { productId: string; quantity: number; shellCount?: number }[]
  note: string
  shipperId?: string | null
}

export const ORDER_STATUSES = ['NHAP', 'HOAN_THANH', 'HUY'] as const
export const PAYMENT_STATUSES = ['CHUA_THANH_TOAN', 'TRA_MOT_PHAN', 'DA_THANH_TOAN'] as const
export const ORDER_SHELL_STATUSES = ['CHUA_XAC_NHAN', 'MUA_VO', 'DA_THU', 'MUON_VO'] as const

export type OrderStatus = (typeof ORDER_STATUSES)[number]
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number]
export type OrderShellStatus = (typeof ORDER_SHELL_STATUSES)[number]
export type FulfillmentType = 'GIAO_TAN_NOI' | 'TAI_CUA_HANG'
export type SortDirection = 'asc' | 'desc'

export type ShellSize = 'NHO' | 'LON'

export type ShellBuybackCondition = 'CUNG_HANG_MOI' | 'CUNG_HANG_CU' | 'KHAC_HANG'

export interface ShellPricing {
  salePrice: Record<ShellSize, number>
  buyback: Record<ShellBuybackCondition, Record<ShellSize, number>>
}

export interface OrderLineShell {
  size: ShellSize
  chargePerUnit: number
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
  shell: OrderLineShell | null
}

export interface ShellBuyback {
  size: ShellSize
  condition: ShellBuybackCondition
  quantity: number
  unitPrice: number
}

export interface ShellAllocation {
  lineId?: string
  size: ShellSize
  buy: number
  exchange: number
  borrow: number
}

export interface OrderShellState {
  status: OrderShellStatus
  quantity: number
  confirmedAt: string | null
  confirmedBy: StaffRef | null
  allocations: readonly ShellAllocation[]
  borrowedQuantity: number
  buybacks: readonly ShellBuyback[]
  returnedQuantity?: number
  note?: string
}

export type ShellAdjustmentKind = 'BO_TIEN_VO' | 'TRU_THU_MUA_VO' | 'THEM_TIEN_VO'

export interface ShellAdjustment {
  id: string
  kind: ShellAdjustmentKind
  amount: number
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
  shellStatus: OrderShellStatus | null
  shellQuantity: number
  shellOutstanding?: number
  totalAmount: number
  paidAmount: number
  debtAmount: number
  storePayoutAmount: number
  storePayoutConfirmedAt: string | null
  seller: StaffRef
  shipper: DeliveryPersonRef | null
  fulfillment: FulfillmentType
  status: OrderStatus
  paymentStatus: PaymentStatus | null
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
  shellChargeAmount: number
  shell: OrderShellState | null
  shellAdjustments: readonly ShellAdjustment[]
  storePayout: { confirmedAmount: number; confirmedAt: string; confirmedBy: StaffRef } | null
  payments: readonly OrderPayment[]
  debtDueDate: string | null
  debtPeriodDays: number | null
  debtDueDateChosen?: boolean
  invoiceNumber: string
  revisions: readonly InvoiceRevision[]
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
  shellStatus: OrderShellStatus | ''
  sortBy: OrderSortField
  sortDir: SortDirection
  page: number
  pageSize: number
}

export interface OrderFilterOptions {
  sellers: readonly StaffRef[]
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

export interface ConfirmShellInput {
  allocations: readonly { lineId?: string; size: ShellSize; buy: number; exchange: number; borrow: number }[]
  buybacks: readonly { size: ShellSize; condition: ShellBuybackCondition; quantity: number }[]
  note?: string
}

export interface ConfirmPaymentInput {
  amount: number
  note?: string
}

export interface AssignShipperInput {
  shipperId: string | null
}
export interface ConfirmOrderInput {
  shell: ConfirmShellInput | null
  amount: number | null
  debtDueDate: string | null
  approveShortage: boolean
  shortageReason?: string
  payoutConfirmed: boolean
}
