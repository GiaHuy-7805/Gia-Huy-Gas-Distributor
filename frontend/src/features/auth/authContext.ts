import { createContext } from 'react'
import type { AuthUser, ChangePasswordRequest, LoginRequest, Role } from './types'

/**
 * - `initializing`: đang khôi phục phiên từ refresh token lúc tải trang;
 * - `unauthenticated`: chưa có phiên;
 * - `authenticated`: đã có phiên và đã có hồ sơ người dùng;
 * - `unavailable`: khôi phục phiên thất bại vì lỗi tạm thời (mất mạng, 5xx); refresh token vẫn được giữ.
 */
export type AuthStatus = 'initializing' | 'unauthenticated' | 'authenticated' | 'unavailable'

export interface AuthContextValue {
  status: AuthStatus
  user: AuthUser | null
  /** POST /api/v1/auth/login: lưu cặp token, trả về người dùng. Lỗi từ backend được ném nguyên (ApiError). */
  login: (request: LoginRequest) => Promise<AuthUser>
  /** Thu hồi refresh token trên máy chủ (best effort) rồi xóa phiên cục bộ; luôn thành công ở phía người dùng. */
  logout: () => Promise<void>
  /** POST /api/v1/auth/change-password: backend trả cặp token mới, phiên cũ bị thu hồi. */
  changePassword: (request: ChangePasswordRequest) => Promise<AuthUser>
  /** GET /api/v1/auth/me: tải lại hồ sơ (họ tên, vai trò, quyền) sau khi thay đổi. */
  reloadProfile: () => Promise<AuthUser>
  /** Thử khôi phục phiên lại khi `status === 'unavailable'`. */
  retryRestore: () => void
  /** Vai trò xem trước khi route guard tắt (không phải phiên thật); `useActor` dùng khi chưa đăng nhập. */
  previewRole?: Role | null
}

export const AuthContext = createContext<AuthContextValue | null>(null)