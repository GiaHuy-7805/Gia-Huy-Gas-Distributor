import { apiRequest } from '../../../shared/api/httpClient'
import { selectAdapter } from '../../../shared/api/serviceAdapter'
import { authMockAdapter } from '../mocks/authMock'
import type { AuthUser, ChangePasswordRequest, LoginRequest, TokenResponse } from '../types'

/**
 * Ranh giới dữ liệu cho Auth. Endpoint backend (đã đối chiếu source):
 * POST /api/auth/login, POST /api/auth/refresh, POST /api/auth/logout (cần Bearer + body {refreshToken}),
 * GET /api/auth/me, POST /api/auth/change-password.
 */
export interface AuthService {
  login(request: LoginRequest): Promise<TokenResponse>
  refresh(refreshToken: string): Promise<TokenResponse>
  logout(refreshToken: string): Promise<void>
  me(): Promise<AuthUser>
  changePassword(request: ChangePasswordRequest): Promise<TokenResponse>
}

const liveAuthService: AuthService = {
  login: (request) => apiRequest('/api/auth/login', { method: 'POST', body: request, auth: false }),
  refresh: (refreshToken) => apiRequest('/api/auth/refresh', { method: 'POST', body: { refreshToken }, auth: false }),
  // Không tự làm mới ở đây: body chứa refresh token cũ, gọi lại sau khi xoay vòng sẽ sót token mới.
  logout: (refreshToken) =>
    apiRequest('/api/auth/logout', { method: 'POST', body: { refreshToken }, retryOnUnauthenticated: false }),
  me: () => apiRequest('/api/auth/me'),
  changePassword: (request) => apiRequest('/api/auth/change-password', { method: 'POST', body: request }),
}

export const authService: AuthService = selectAdapter<AuthService>({
  mock: authMockAdapter,
  live: liveAuthService,
})
