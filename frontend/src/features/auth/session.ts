import { API_ERROR_CODES, ApiError, CLIENT_ERROR_CODES } from '../../shared/api/ApiError'
import { setAccessTokenProvider } from '../../shared/api/httpClient'
import { authService } from './services/authService'
import { sessionStore } from './sessionStore'
import type { TokenResponse } from './types'

setAccessTokenProvider(sessionStore.getAccessToken)

let inflight: Promise<TokenResponse | null> | null = null

/** Backend trả 401/403 cho refresh token sai, hết hạn, đã dùng hoặc tài khoản bị khóa: phiên chắc chắn mất. */
function isDefinitiveRejection(error: unknown): boolean {
  return error instanceof ApiError && (error.status === 401 || error.status === 403)
}

/** Khóa liên tab (Web Locks) để hai tab không cùng dùng một refresh token (REFRESH_TOKEN_REUSED). */
function withCrossTabLock<T>(task: () => Promise<T>): Promise<T> {
  const locks = typeof navigator === 'undefined' ? undefined : navigator.locks
  return locks ? (locks.request('GiaHuyGas-auth-refresh', task) as Promise<T>) : task()
}

/**
 * Làm mới phiên bằng refresh token đang lưu. Refresh token chỉ dùng được MỘT lần, nên mọi lời gọi
 * đồng thời (StrictMode, nhiều request cùng gặp 401) phải dùng chung một lần gọi.
 * - Thành công: lưu cặp token mới, trả `TokenResponse`.
 * - Không có token hoặc bị từ chối: xóa phiên, trả `null`.
 * - Lỗi tạm thời (mất mạng, 5xx): giữ nguyên token và ném lỗi để nơi gọi cho thử lại.
 */
export function refreshSession(): Promise<TokenResponse | null> {
  if (inflight) return inflight
  if (!sessionStore.getRefreshToken()) return Promise.resolve(null)

  inflight = withCrossTabLock(async () => {
    // Đọc lại trong khóa: tab khác có thể vừa xoay vòng hoặc đăng xuất.
    const refreshToken = sessionStore.getRefreshToken()
    return refreshToken ? authService.refresh(refreshToken) : null
  })
    .then((response) => {
      if (!response) return null
      sessionStore.setTokens(response)
      return response
    })
    .catch((error: unknown) => {
      if (isDefinitiveRejection(error)) {
        sessionStore.clear()
        return null
      }
      throw error
    })
    .finally(() => {
      inflight = null
    })
  return inflight
}

export function isConnectionFailure(error: unknown): boolean {
  return error instanceof ApiError && error.code === CLIENT_ERROR_CODES.network
}

/**
 * Thu hồi refresh token trên máy chủ (best effort, không ném lỗi). Nếu access token đã hết hạn thì
 * làm mới một lần rồi thu hồi cặp token mới, nếu không token mới sẽ còn sống trên máy chủ.
 */
export async function revokeSessionOnServer(): Promise<void> {
  const refreshToken = sessionStore.getRefreshToken()
  if (!refreshToken) return
  try {
    await authService.logout(refreshToken)
  } catch (error) {
    if (!(error instanceof ApiError && error.code === API_ERROR_CODES.unauthenticated)) return
    try {
      const tokens = await refreshSession()
      if (tokens) await authService.logout(tokens.refreshToken)
    } catch {
      // Không thu hồi được: refresh token tự hết hạn theo cấu hình backend.
    }
  }
}
