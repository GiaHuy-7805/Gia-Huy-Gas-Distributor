import { env } from '../../shared/config/env'

/**
 * Nơi giữ token của phiên đăng nhập (theo docs/05-api/auth-api.md). Đây là nơi DUY NHẤT đọc/ghi token:
 * - access token: chỉ trong bộ nhớ, mất khi tải lại trang (sẽ được khôi phục bằng refresh token);
 * - refresh token: localStorage để giữ đăng nhập qua các lần mở lại.
 * Không bao giờ ghi token vào log, URL hay giao diện.
 */
/** Tách khóa theo chế độ để token giả lập không lẫn với token thật. */
export const REFRESH_TOKEN_KEY = `GiaHuyGas.auth.refreshToken.${env.useMock ? 'mock' : 'live'}`


let accessToken: string | null = null

function readStorage(): string | null {
  try {
    return window.localStorage.getItem(REFRESH_TOKEN_KEY)
  } catch {
    return null
  }
}

function writeStorage(value: string | null): void {
  try {
    if (value === null) window.localStorage.removeItem(REFRESH_TOKEN_KEY)
    else window.localStorage.setItem(REFRESH_TOKEN_KEY, value)
  } catch {
    // Trình duyệt chặn lưu trữ: phiên vẫn chạy trong bộ nhớ nhưng sẽ mất khi tải lại.
  }
}

export const sessionStore = {
  getAccessToken: (): string | null => accessToken,
  getRefreshToken: (): string | null => readStorage(),
  setTokens(tokens: { accessToken: string; refreshToken: string }): void {
    accessToken = tokens.accessToken
    writeStorage(tokens.refreshToken)
  },
  clear(): void {
    accessToken = null
    writeStorage(null)
  },
}
