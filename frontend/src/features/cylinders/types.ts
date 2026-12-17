import type { CustomerGroup, CustomerRef, StaffRef } from '../../shared/types/directory'

export type { CustomerGroup, CustomerRef, StaffRef }

/** Nợ vỏ (số vỏ khách đang mượn) là một khoản riêng, KHÔNG phải công nợ tiền (BR-02, mục Vỏ bình). */
export const SYSTEM_STATUS_CODES = { outstanding: 'CHUA_THU_HOI', returned: 'DA_THU_HOI' } as const

/** Danh mục trạng thái vỏ do ADMIN cấu hình, không cần sửa code (UC-15). */
export interface ShellStatus {
  code: string
  name: string
  description: string
  /** Hai trạng thái mặc định: không đổi mã, không tắt được. */
  isSystem: boolean
  active: boolean
}

export interface CreateShellStatusInput {
  code: string
  name: string
  description: string
}

export interface UpdateShellStatusInput {
  name: string
  description: string
  active: boolean
}

/** Loại bình theo BR-05b (mức cọc cấu hình theo loại bình lớn/nhỏ). */
export type CylinderType = 'LON' | 'NHO'
export const CYLINDER_TYPE_LABELS: Record<CylinderType, string> = { LON: 'Bình lớn', NHO: 'Bình nhỏ' }

export interface OrderRef {
  id: string
  code: string
}

/** Tình trạng vỏ khi thu hồi. Vỏ hỏng, rỉ, hết hạn kiểm định không được nhận (BR-05). */
export type ShellCondition = 'DUNG_DUOC' | 'HONG'
export const SHELL_CONDITION_LABELS: Record<ShellCondition, string> = {
  DUNG_DUOC: 'Còn dùng được',
  HONG: 'Hỏng, rỉ hoặc hết hạn kiểm định',
}

export interface ShellReturnRecord {
  id: string
  quantity: number
  condition: ShellCondition
  /** Ngày thu hồi thực tế, `yyyy-MM-dd`. */
  returnedOn: string
  note?: string
  recordedBy: StaffRef
}

/** Một khoản nợ vỏ phát sinh từ đơn V2 (khách mượn vỏ). */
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
  statusCode: string
  statusName: string
  returns: readonly ShellReturnRecord[]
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

/** Cọc vỏ của V3: khoản phải hoàn cho khách, KHÔNG phải doanh thu (BR-05b). */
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

export interface RecordReturnInput {
  debtId: string
  quantity: number
  condition: ShellCondition
  returnedOn: string
  note: string
}

/** Kết quả thu hồi: backend giảm nợ vỏ và tăng vỏ rỗng trong kho trong cùng một nghiệp vụ. */
export interface RecordReturnResult {
  debt: ShellDebt
  quantityReturned: number
  outstandingBefore: number
  outstandingAfter: number
  emptyShellsAdded: number
}

export interface RefundDepositInput {
  depositId: string
  /** Người thao tác xác nhận đã nhận lại đủ số vỏ. */
  receivedShells: boolean
  amount: number
  method: string
  note: string
}
