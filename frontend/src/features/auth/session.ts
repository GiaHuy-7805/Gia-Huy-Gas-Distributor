import { API_ERROR_CODES, ApiError, CLIENT_ERROR_CODES } from '../../shared/api/ApiError'
import { setAccessTokenProvider } from '../../shared/api/httpClient'
import { authService } from './services/authService'
import { sessionStore } from './sessionStore'
import type { TokenResponse } from './types'

setAccessTokenProvider(sessionStore.getAccessToken)

let inflight: Promise<TokenResponse | null> | null = null

function isDefinitiveRejection(error: unknown): boolean {
  return error instanceof ApiError && (error.status === 401 || error.status === 403)
}

function withCrossTabLock<T>(task: () => Promise<T>): Promise<T> {
  const locks = typeof navigator === 'undefined' ? undefined : navigator.locks
  return locks ? (locks.request('GiaHuyGas-auth-refresh', task) as Promise<T>) : task()
}

export function refreshSession(): Promise<TokenResponse | null> {
  if (inflight) return inflight
  if (!sessionStore.getRefreshToken()) return Promise.resolve(null)

  inflight = withCrossTabLock(async () => {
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
    }
  }
}
