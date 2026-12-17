import type { PageResult } from '../../shared/api/types'
import type { Role } from '../auth/types'

/**
 * Nhật ký thao tác (UC-22, BR-24): chỉ đọc. Backend CHƯA có bảng/endpoint nhật ký, nên mọi tên trường,
 * mã module và mã hành động dưới đây là HỢP ĐỒNG DỰ KIẾN của frontend, cần đối chiếu khi backend có API.
 * Phạm vi module lấy từ BR-24 (giá, kho, đơn, thanh toán, hạn mức nợ) và BR-27, BR-05b, BR-26.
 */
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

/** BR-24: "thêm, sửa, hủy". */
export const AUDIT_ACTIONS = ['CREATE', 'UPDATE', 'CANCEL'] as const
export type AuditAction = (typeof AUDIT_ACTIONS)[number]

export const AUDIT_ACTION_LABELS: Record<AuditAction, string> = {
  CREATE: 'Thêm',
  UPDATE: 'Sửa',
  CANCEL: 'Hủy',
}

/** Kiểu giá trị để định dạng khi hiển thị; tiền là VND số nguyên do backend gửi. */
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
  /** ISO-8601 UTC; luôn hiển thị theo giờ Việt Nam. */
  occurredAt: string
  actorId: string
  actorName: string
  actorRole: Role
  module: AuditModule
  action: AuditAction
  /** Loại đối tượng (ví dụ `Đơn hàng`, `Giá mặc định`) và mã để tra cứu (mã đơn, mã khách...). */
  targetType: string
  targetCode: string
  description: string
  /** Lý do do người thao tác nhập (bắt buộc khi hủy đơn, BR-18). */
  reason?: string
  /** Giá trị cũ/mới; mảng rỗng nếu backend không có chi tiết. */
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
  /** Tìm theo mã đối tượng (mã đơn, mã khách...) hoặc mô tả. */
  search: string
  actorId: string | 'ALL'
  module: AuditModule | 'ALL'
  action: AuditAction | 'ALL'
  /** `YYYY-MM-DD` theo ngày Việt Nam, bao gồm cả hai đầu; rỗng = không giới hạn. */
  dateFrom: string
  dateTo: string
}

export interface AuditListParams extends AuditFilters {
  sortBy: AuditSortField
  sortDir: AuditSortDirection
  page: number
  pageSize: number
}

/** Service chỉ có thao tác đọc: nhật ký không thêm, sửa, xóa từ giao diện. */
export interface AuditService {
  list(params: AuditListParams, signal?: AbortSignal): Promise<PageResult<AuditLogEntry>>
  /** Danh sách người thao tác để lọc. */
  actors(signal?: AbortSignal): Promise<AuditActor[]>
  /** Toàn bộ bản ghi khớp bộ lọc (không phân trang) để xuất CSV. */
  exportAll(params: Omit<AuditListParams, 'page' | 'pageSize'>, signal?: AbortSignal): Promise<AuditLogEntry[]>
}

export const AUDIT_PAGE_SIZE = 20
