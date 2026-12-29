import type { CustomerGroup, CustomerRef, StaffRef } from '../../shared/types/directory'

export type { CustomerGroup, CustomerRef, StaffRef }

export type CylinderType = 'LON' | 'NHO'
export const CYLINDER_TYPE_LABELS: Record<CylinderType, string> = { LON: 'Bình lớn', NHO: 'Bình nhỏ' }

export interface OrderRef {
  id: string
  code: string
}

export interface ShellDebt {
  id: string
  customer: CustomerRef
  cylinderType: CylinderType
  productName: string
  quantity: number
  returnedQuantity: number
  outstandingQuantity: number
  borrowedAt: string
  order: OrderRef
}

export interface DebtCustomerSummary {
  customer: CustomerRef
  outstandingQuantity: number
  oldestBorrowedAt: string
  orders: readonly OrderRef[]
  debts: readonly ShellDebt[]
}

export type DepositStatus = 'DANG_GIU' | 'DA_HOAN'

export interface DepositRefund {
  refundedAt: string
  amount: number
  method: string
  refundedBy: StaffRef
  note?: string
}

export interface ShellDeposit {
  id: string
  customer: CustomerRef
  cylinderType: CylinderType
  productName: string
  quantity: number
  amount: number
  receivedAt: string
  order: OrderRef
  status: DepositStatus
  refund: DepositRefund | null
}

export interface DepositListQuery {
  q: string
  status: DepositStatus | ''
  cylinderType: CylinderType | ''
  page: number
  pageSize: number
}

export interface DepositPage {
  items: readonly ShellDeposit[]
  total: number
  page: number
  pageSize: number
  holdingCount: number
  holdingAmount: number
}

export interface DebtCustomerQuery {
  q: string
  group: CustomerGroup | ''
  page: number
  pageSize: number
}

export interface PageResult<T> {
  items: readonly T[]
  total: number
  page: number
  pageSize: number
}

export interface RefundDepositInput {
  depositId: string
  receivedShells: boolean
  amount: number
  method: string
  note: string
}
