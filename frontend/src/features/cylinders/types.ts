import type { CustomerGroup, CustomerRef, StaffRef } from '../../shared/types/directory'

export type { CustomerGroup, CustomerRef, StaffRef }

/** Nợ vỏ (số vỏ khách đang mượn) là một khoản riêng, KHÔNG phải công nợ tiền (BR-02, mục Vỏ bình). */

/** Loại bình: NHO = 12kg, LON = 45kg (cùng `ShellSize` của module Đơn hàng). */
export type CylinderType = 'LON' | 'NHO'
export const CYLINDER_TYPE_LABELS: Record<CylinderType, string> = { LON: 'Bình lớn', NHO: 'Bình nhỏ' }

export interface OrderRef {
  id: string
  code: string
}

/**
 * Một khoản nợ vỏ theo từng đơn và từng loại bình: suy ra từ `shell.allocations[].borrow` của đơn (quản lý chọn "Mượn vỏ"),
 * trừ số đã thu lại. Mỗi (đơn, loại bình) chỉ xuất hiện một lần nên không đếm lặp.
 */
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

/** Cọc vỏ CŨ (dữ liệu lịch sử, đơn mới không tạo cọc): khoản phải hoàn cho khách, KHÔNG phải doanh thu. */
export interface ShellDeposit {
  id: string
  customer: CustomerRef
  cylinderType: CylinderType
  productName: string
  /** Số vỏ khách đang giữ ứng với khoản cọc này. */
  quantity: number
  /** Số tiền cọc, VND số nguyên. */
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
  /** Do backend tính; frontend chỉ hiển thị. */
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
  /** Người thao tác xác nhận đã nhận lại đủ số vỏ. */
  receivedShells: boolean
  amount: number
  method: string
  note: string
}
