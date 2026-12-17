/**
 * Quy tắc mật khẩu khớp backend (`ChangePasswordRequest` + `AuthService.changePassword`):
 * - currentPassword: bắt buộc (không giới hạn độ dài).
 * - newPassword: bắt buộc, 8–100 ký tự; phải có chữ (Unicode) và số; phải khác mật khẩu hiện tại.
 * Backend vẫn là nơi kiểm tra cuối cùng; các hàm này chỉ báo lỗi sớm ngay dưới ô nhập.
 */
export const PASSWORD_LIMITS = { min: 8, max: 100 } as const

export type ChangePasswordFieldErrors = Partial<Record<'currentPassword' | 'newPassword' | 'confirmPassword', string>>

export function validateChangePassword(values: {
  currentPassword: string
  newPassword: string
  confirmPassword: string
}): ChangePasswordFieldErrors {
  const errors: ChangePasswordFieldErrors = {}
  if (values.currentPassword.trim() === '') errors.currentPassword = 'Vui lòng nhập mật khẩu hiện tại'

  if (values.newPassword.trim() === '') {
    errors.newPassword = 'Vui lòng nhập mật khẩu mới'
  } else if (values.newPassword.length < PASSWORD_LIMITS.min || values.newPassword.length > PASSWORD_LIMITS.max) {
    errors.newPassword = `Mật khẩu mới từ ${PASSWORD_LIMITS.min} đến ${PASSWORD_LIMITS.max} ký tự`
  } else if (!/\p{L}/u.test(values.newPassword) || !/\d/.test(values.newPassword)) {
    errors.newPassword = 'Mật khẩu mới phải gồm cả chữ và số'
  } else if (values.newPassword === values.currentPassword) {
    errors.newPassword = 'Mật khẩu mới phải khác mật khẩu hiện tại'
  }

  if (values.confirmPassword === '') errors.confirmPassword = 'Vui lòng nhập lại mật khẩu mới'
  else if (values.confirmPassword !== values.newPassword) errors.confirmPassword = 'Mật khẩu nhập lại không khớp'
  return errors
}
