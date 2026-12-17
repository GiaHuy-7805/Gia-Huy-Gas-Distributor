import { ROLES, type Role } from '../auth/types'
import type { CreateStaffRequest, UpdateStaffProfileRequest } from './types'

/** Kiểm tra dữ liệu ở giao diện cho nhanh; backend vẫn là nơi kiểm tra cuối cùng. */
export type FieldErrorMap = Record<string, string>

/** Giới hạn theo schema `users` (V1): username 50, họ tên 150, điện thoại 20, email 150. */
export const LIMITS = {
  username: 50,
  fullName: 150,
  phone: 20,
  email: 150,
  passwordMin: 8,
  passwordMax: 100,
} as const

/**
 * Quy tắc ký tự của username chưa có trong backend (DB chỉ chốt VARCHAR(50), duy nhất).
 * GIẢ ĐỊNH: 3–50 ký tự, chữ thường không dấu, số, `.`, `_`, `-`. Cần backend xác nhận.
 */
const USERNAME_PATTERN = /^[a-z0-9._-]{3,50}$/
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const PHONE_PATTERN = /^[0-9+().\s-]{6,20}$/
const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/

export function normalizeOptional(value: string): string | null {
  const trimmed = value.trim()
  return trimmed === '' ? null : trimmed
}

export function validateUsername(value: string): string | null {
  const username = value.trim()
  if (username === '') return 'Vui lòng nhập tên đăng nhập'
  if (username.length > LIMITS.username) return `Tên đăng nhập tối đa ${LIMITS.username} ký tự`
  if (!USERNAME_PATTERN.test(username)) {
    return 'Tên đăng nhập từ 3 ký tự, chỉ gồm chữ thường không dấu, số, dấu chấm, gạch dưới hoặc gạch ngang'
  }
  return null
}

/** Theo docs/05-api/auth-api.md: 8–100 ký tự, có chữ và số. */
export function validatePassword(value: string): string | null {
  if (value === '') return 'Vui lòng nhập mật khẩu ban đầu'
  if (value.length < LIMITS.passwordMin || value.length > LIMITS.passwordMax) {
    return `Mật khẩu từ ${LIMITS.passwordMin} đến ${LIMITS.passwordMax} ký tự`
  }
  if (!/\p{L}/u.test(value) || !/\d/.test(value)) return 'Mật khẩu phải có cả chữ và số'
  return null
}

export function validateDate(value: string, label: string): string | null {
  if (value === '') return `Vui lòng chọn ${label}`
  if (!ISO_DATE_PATTERN.test(value) || Number.isNaN(new Date(`${value}T00:00:00Z`).getTime())) {
    return `${label[0].toUpperCase()}${label.slice(1)} không hợp lệ`
  }
  return null
}

export function validateRoles(roles: readonly string[]): string | null {
  if (roles.length === 0) return 'Vui lòng chọn vai trò'
  const known: readonly string[] = ROLES
  if (roles.some((role) => !known.includes(role))) return 'Vai trò không hợp lệ'
  if (new Set(roles).size !== roles.length) return 'Vai trò bị trùng'
  return null
}

interface ProfileFields {
  fullName: string
  phone: string | null
  email: string | null
  hiredDate: string
}

export function validateProfile(values: ProfileFields): FieldErrorMap {
  const errors: FieldErrorMap = {}
  const fullName = values.fullName.trim()
  if (fullName === '') errors.fullName = 'Vui lòng nhập họ tên'
  else if (fullName.length > LIMITS.fullName) errors.fullName = `Họ tên tối đa ${LIMITS.fullName} ký tự`

  if (values.phone !== null && !PHONE_PATTERN.test(values.phone)) {
    errors.phone = 'Số điện thoại không hợp lệ (6–20 ký tự số)'
  }
  if (values.email !== null) {
    if (values.email.length > LIMITS.email) errors.email = `Email tối đa ${LIMITS.email} ký tự`
    else if (!EMAIL_PATTERN.test(values.email)) errors.email = 'Email không hợp lệ'
  }
  const hiredError = validateDate(values.hiredDate, 'ngày vào làm')
  if (hiredError) errors.hiredDate = hiredError
  return errors
}

export function validateCreateStaff(request: CreateStaffRequest): FieldErrorMap {
  const errors = validateProfile(request)
  const usernameError = validateUsername(request.username)
  if (usernameError) errors.username = usernameError
  const rolesError = validateRoles(request.roles)
  if (rolesError) errors.roles = rolesError
  const passwordError = validatePassword(request.initialPassword)
  if (passwordError) errors.initialPassword = passwordError
  return errors
}

export function validateUpdateProfile(request: UpdateStaffProfileRequest): FieldErrorMap {
  return validateProfile(request)
}

export function isRole(value: string): value is Role {
  const known: readonly string[] = ROLES
  return known.includes(value)
}
