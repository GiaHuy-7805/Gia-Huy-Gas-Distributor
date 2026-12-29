import type { PageResult } from '../../shared/api/types'
import type { Role } from '../auth/types'

export const AUDIT_MODULES = ['PRICE', 'INVENTORY', 'ORDER', 'PAYMENT', 'CUSTOMER', 'SHELL', 'SETTING', 'USER'] as const
export type AuditModule = (typeof AUDIT_MODULES)[number]

export const AUDIT_MODULE_LABELS: Record<AuditModule, string> = {
  PRICE: 'Giá',
  INVENTORY: 'Kho',
  ORDER: 'Đơn hàng',
  PAYMENT: 'Thanh toán, công nợ',
  CUSTOMER: 'Khách hàng, hạn mức nợ',
  SHELL: 'Vỏ bình, cọc',
  SETTING: 'Cài đặt',
  USER: 'Người dùng, nhân viên',
}

export const AUDIT_ACTIONS = ['CREATE', 'UPDATE', 'CANCEL'] as const
export type AuditAction = (typeof AUDIT_ACTIONS)[number]

export const AUDIT_ACTION_LABELS: Record<AuditAction, string> = {
  CREATE: 'Thêm',
  UPDATE: 'Sửa',
  CANCEL: 'Hủy',
}

export type AuditValueType = 'text' | 'money' | 'number'

export interface AuditChange {
  field: string
  label: string
  oldValue: string | number | null
  newValue: string | number | null
  valueType?: AuditValueType
}

export interface AuditLogEntry {
  id: string
  occurredAt: string
  actorId: string
  actorName: string
  actorRole: Role
  module: AuditModule
  action: AuditAction
  targetType: string
  targetCode: string
  description: string
  reason?: string
  changes: AuditChange[]
}

export interface AuditActor {
  id: string
  name: string
  role: Role
}

export type AuditSortField = 'occurredAt' | 'actorName' | 'module' | 'action'
export type AuditSortDirection = 'asc' | 'desc'

export interface AuditFilters {
  search: string
  actorId: string | 'ALL'
  module: AuditModule | 'ALL'
  action: AuditAction | 'ALL'
  dateFrom: string
  dateTo: string
}

export interface AuditListParams extends AuditFilters {
  sortBy: AuditSortField
  sortDir: AuditSortDirection
  page: number
  pageSize: number
}

export interface AuditService {
  list(params: AuditListParams, signal?: AbortSignal): Promise<PageResult<AuditLogEntry>>
  actors(signal?: AbortSignal): Promise<AuditActor[]>
  exportAll(params: Omit<AuditListParams, 'page' | 'pageSize'>, signal?: AbortSignal): Promise<AuditLogEntry[]>
}

export const AUDIT_PAGE_SIZE = 20
