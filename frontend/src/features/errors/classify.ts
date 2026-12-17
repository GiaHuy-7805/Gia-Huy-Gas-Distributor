import { isRouteErrorResponse } from 'react-router-dom'
import { ApiError, CLIENT_ERROR_CODES } from '../../shared/api/ApiError'

export type ErrorKind = 'forbidden' | 'not-found' | 'connection' | 'server'

/** Thông điệp trình duyệt báo khi không tải được chunk trang động (mất mạng hoặc vừa triển khai bản mới). */
const CHUNK_LOAD_PATTERNS = [
  'failed to fetch dynamically imported module',
  'error loading dynamically imported module',
  'importing a module script failed',
]

/** Phân loại lỗi để chọn đúng trang: 403 khác 404, mất kết nối khác lỗi hệ thống. */
export function classifyError(error: unknown, online: boolean = typeof navigator === 'undefined' ? true : navigator.onLine): ErrorKind {
  if (isRouteErrorResponse(error)) {
    if (error.status === 403) return 'forbidden'
    if (error.status === 404) return 'not-found'
    return 'server'
  }
  if (error instanceof ApiError) {
    if (error.status === 0 || error.code === CLIENT_ERROR_CODES.network) return 'connection'
    if (error.status === 403) return 'forbidden'
    if (error.status === 404) return 'not-found'
    return 'server'
  }
  if (error instanceof Error) {
    const message = error.message.toLowerCase()
    if (CHUNK_LOAD_PATTERNS.some((pattern) => message.includes(pattern))) return 'connection'
  }
  return online ? 'server' : 'connection'
}
