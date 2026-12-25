import { ApiError } from '../../../shared/api/ApiError'
import { apiRequest } from '../../../shared/api/httpClient'
import { selectAdapter } from '../../../shared/api/serviceAdapter'
import { authMockAdapter } from '../mocks/authMock'
import { toSupportedUser } from '../permissions'
import { AUTH_ERROR_CODES, type AuthUser, type ChangePasswordRequest, type LoginRequest, type TokenResponse } from '../types'

/**
 * Ranh giới dữ liệu cho Auth. Endpoint backend (đã đối chiếu source):
 * POST /api/v1/auth/login, POST /api/v1/auth/refresh, POST /api/v1/auth/logout (cần Bearer + body {refreshToken}),
 * GET /api/v1/auth/me, POST /api/v1/auth/change-password.
 */
export interface AuthService {
  login(request: LoginRequest): Promise<TokenResponse>
  refresh(refreshToken: string): Promise<TokenResponse>
  logout(refreshToken: string): Promise<void>
  me(): Promise<AuthUser>
  changePassword(request: ChangePasswordRequest): Promise<TokenResponse>
}

const liveAuthService: AuthService = {
  login: (request) => apiRequest('/api/v1/auth/login', { method: 'POST', body: request, auth: false }),
  refresh: (refreshToken) => apiRequest('/api/v1/auth/refresh', { method: 'POST', body: { refreshToken }, auth: false }),
  // Không tự làm mới ở đây: body chứa refresh token cũ, gọi lại sau khi xoay vòng sẽ sót token mới.
  logout: (refreshToken) =>
    apiRequest('/api/v1/auth/logout', { method: 'POST', body: { refreshToken }, retryOnUnauthenticated: false }),
  me: () => apiRequest('/api/v1/auth/me'),
  changePassword: (request) => apiRequest('/api/v1/auth/change-password', { method: 'POST', body: request }),
}

function requireSupportedUser(user: AuthUser): AuthUser {
  const supported = toSupportedUser(user)
  if (!supported) {
    throw new ApiError({
      status: 403,
      code: AUTH_ERROR_CODES.roleNotSupported,
      message: 'Tài khoản này không còn quyền đăng nhập. Chỉ Chủ cửa hàng và Quản lý được dùng hệ thống.',
    })
  }
  return supported
}

const withSupportedUser = (response: TokenResponse): TokenResponse => ({ ...response, user: requireSupportedUser(response.user) })

const baseAuthService = selectAdapter<AuthService>({
  mock: authMockAdapter,
  live: liveAuthService,
})

/**
 * Chỉ ADMIN/MANAGER được có phiên. Phiên hoặc tài khoản chỉ còn vai trò cũ (STAFF/SHIPPER) bị từ chối bằng 403
 * `ROLE_NOT_SUPPORTED` — `refreshSession` coi đó là phiên mất và xóa token, buộc đăng nhập lại; không nâng quyền.
 */
export const authService: AuthService = {
  login: async (request) => withSupportedUser(await baseAuthService.login(request)),
  refresh: async (refreshToken) => withSupportedUser(await baseAuthService.refresh(refreshToken)),
  logout: (refreshToken) => baseAuthService.logout(refreshToken),
  me: async () => requireSupportedUser(await baseAuthService.me()),
  changePassword: async (request) => withSupportedUser(await baseAuthService.changePassword(request)),
}
