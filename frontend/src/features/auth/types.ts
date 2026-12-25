/** Vai trò theo docs/01-nghiep-vu/Phan quyen. Backend trả mã không kèm tiền tố ROLE_. */
export const ROLES = ['ADMIN', 'MANAGER'] as const
export type Role = (typeof ROLES)[number]

export const ROLE_LABELS: Record<Role, string> = {
  ADMIN: 'Chủ cửa hàng',
  MANAGER: 'Quản lý',
}

/** Khớp `MeResponse` của backend (đã đối chiếu với source `AuthController`). */
export interface AuthUser {
  id: string
  username: string
  fullName: string
  roles: readonly string[]
  /** Mã quyền do backend cấp qua migration; frontend không tự đặt tên mã quyền. */
  permissions: readonly string[]
  mustChangePassword: boolean
}


/** Danh tính tối thiểu truyền cho các service mock để giới hạn dữ liệu theo vai trò. */
export interface ViewerIdentity {
  id: string
  roles: readonly string[]
}

export interface LoginRequest {
  username: string
  password: string
}

export interface ChangePasswordRequest {
  currentPassword: string
  newPassword: string
}

/** Khớp `TokenResponse` của backend. `expiresIn` tính bằng giây. */
export interface TokenResponse {
  accessToken: string
  refreshToken: string
  tokenType: string
  expiresIn: number
  mustChangePassword: boolean
  user: AuthUser
}

/** Mã lỗi của nhóm /api/v1/auth/* do backend trả về. */
export const AUTH_ERROR_CODES = {
  validation: 'VALIDATION_ERROR',
  invalidCredentials: 'INVALID_CREDENTIALS',
  accountDisabled: 'ACCOUNT_DISABLED',
  refreshTokenInvalid: 'REFRESH_TOKEN_INVALID',
  refreshTokenReused: 'REFRESH_TOKEN_REUSED',
  passwordChangeRequired: 'PASSWORD_CHANGE_REQUIRED',
  currentPasswordWrong: 'CURRENT_PASSWORD_WRONG',
  weakPassword: 'WEAK_PASSWORD',
  passwordUnchanged: 'PASSWORD_UNCHANGED',
  /** Mã của frontend: tài khoản/phiên chỉ còn vai trò đã bị bỏ (STAFF, SHIPPER...). */
  roleNotSupported: 'ROLE_NOT_SUPPORTED',
} as const
