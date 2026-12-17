import { ApiError, CLIENT_ERROR_CODES } from './ApiError'
import type { FieldErrors } from './types'

const FALLBACK_MESSAGE = 'Đã xảy ra lỗi không xác định. Vui lòng thử lại.'

/** Chỉ thông báo cho mã lỗi do frontend sinh; mã của backend dùng nguyên `message` từ server. */
const CLIENT_MESSAGES: Record<string, string> = {
  [CLIENT_ERROR_CODES.network]: 'Không kết nối được máy chủ. Kiểm tra mạng hoặc địa chỉ API rồi thử lại.',
  [CLIENT_ERROR_CODES.invalidResponse]: 'Máy chủ trả về dữ liệu không đúng định dạng.',
  [CLIENT_ERROR_CODES.notImplemented]: 'Chức năng này chưa được hỗ trợ ở chế độ hiện tại.',
}

export function getErrorMessage(error: unknown, fallback: string = FALLBACK_MESSAGE): string {
  if (error instanceof ApiError) {
    return error.code === CLIENT_ERROR_CODES.notImplemented
      ? `${CLIENT_MESSAGES[error.code]} (${error.message})`
      : (CLIENT_MESSAGES[error.code] ?? (error.message || fallback))
  }
  return fallback
}

/** Lỗi theo từng trường (VALIDATION_ERROR) để hiện ngay dưới ô nhập. */
export function getFieldErrors(error: unknown): FieldErrors {
  return error instanceof ApiError ? error.fieldErrors : {}
}
