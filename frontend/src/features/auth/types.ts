export const ROLES = ['ADMIN', 'MANAGER'] as const
export type Role = (typeof ROLES)[number]

export const ROLE_LABELS: Record<Role, string> = {
  ADMIN: 'Chủ cửa hàng',
  MANAGER: 'Quản lý',
}

export interface AuthUser {
  id: string
  username: string
  fullName: string
  roles: readonly string[]
  permissions: readonly string[]
  mustChangePassword: boolean
}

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

export interface TokenResponse {
  accessToken: string
  refreshToken: string
  tokenType: string
  expiresIn: number
  mustChangePassword: boolean
  user: AuthUser
}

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
  roleNotSupported: 'ROLE_NOT_SUPPORTED',
} as const
