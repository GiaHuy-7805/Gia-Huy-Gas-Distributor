import type { Role } from '../auth/types'

/**
 * Mã quyền do migration V2 của backend cấp (docs: backend/.../V2__seed_roles_permissions_admin.sql).
 * ADMIN: USER_READ + USER_WRITE. MANAGER: chỉ USER_READ. Không tự đặt thêm mã mới ở frontend.
 */
export const USER_PERMISSIONS = {
  read: 'USER_READ',
  write: 'USER_WRITE',
} as const

/** Trạng thái tài khoản đăng nhập (cột `users.status`). */
export type AccountStatus = 'ACTIVE' | 'LOCKED'

/** Trạng thái làm việc theo BR-26 (cột `users.employment_status`). */
export type EmploymentStatus = 'DANG_LAM' | 'DA_NGHI'

/**
 * Hồ sơ nhân viên = người dùng hệ thống. Các trường bám theo bảng `users` + `user_roles`.
 * Tên trường của DTO REST chưa tồn tại ở backend: cần đối chiếu lại khi có API thật.
 * `hiredDate`, `leftDate` là ngày thuần `YYYY-MM-DD`; `lastLoginAt` là ISO-8601 UTC.
 */
export interface StaffUser {
  id: string
  username: string
  fullName: string
  phone: string | null
  email: string | null
  roles: readonly Role[]
  accountStatus: AccountStatus
  employmentStatus: EmploymentStatus
  hiredDate: string | null
  leftDate: string | null
  mustChangePassword: boolean
  lastLoginAt: string | null
  /** Khóa lạc quan (`users.version`): gửi lại khi sửa để phát hiện xung đột. */
  version: number
}

export type EmploymentFilter = EmploymentStatus | 'ALL'
export type RoleFilter = Role | 'ALL'
export type AccountFilter = AccountStatus | 'ALL'

export interface StaffListQuery {
  search: string
  employment: EmploymentFilter
  role: RoleFilter
  account: AccountFilter
  /** Bắt đầu từ 1. */
  page: number
  pageSize: number
}

export interface StaffListResult {
  items: StaffUser[]
  /** Tổng số dòng khớp bộ lọc (trước khi phân trang). */
  total: number
  /** Số nhân viên theo trạng thái làm việc, áp dụng tìm kiếm/vai trò/tài khoản nhưng bỏ qua bộ lọc trạng thái làm việc. */
  counts: Record<EmploymentFilter, number>
}

export interface CreateStaffRequest {
  username: string
  fullName: string
  phone: string | null
  email: string | null
  hiredDate: string
  roles: readonly Role[]
  /** Mật khẩu ban đầu do ADMIN đặt; chính sách: 8–100 ký tự, có chữ và số (theo auth-api.md). */
  initialPassword: string
}

export interface UpdateStaffProfileRequest {
  fullName: string
  phone: string | null
  email: string | null
  hiredDate: string
  version: number
}

export interface ChangeRolesRequest {
  roles: readonly Role[]
  reason: string | null
  version: number
}

export interface LockAccountRequest {
  reason: string | null
  version: number
}

export interface UnlockAccountRequest {
  version: number
}

export interface MarkLeftRequest {
  leftDate: string
  reason: string | null
  version: number
}

export interface ReinstateRequest {
  /** Mở khóa đăng nhập cùng lúc với việc cho đi làm lại. */
  unlockAccount: boolean
  reason: string | null
  version: number
}

/**
 * Thao tác nào BẮT BUỘC nhập lý do. API chưa có nên đây là giả định của giao diện;
 * đổi tại một chỗ này khi backend chốt (BR-24 chỉ yêu cầu ghi nhật ký người/thời điểm/giá trị cũ-mới).
 */
export const REASON_REQUIRED = {
  lock: true,
  leave: true,
  roles: false,
  reinstate: false,
} as const

export const MAX_REASON_LENGTH = 500
