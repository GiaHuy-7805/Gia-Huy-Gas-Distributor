import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { setAuthEventHandlers } from '../../shared/api/httpClient'
import { AuthContext, type AuthContextValue, type AuthStatus } from './authContext'
import { refreshSession, revokeSessionOnServer } from './session'
import { authService } from './services/authService'
import { sessionStore } from './sessionStore'
import type { AuthUser, ChangePasswordRequest, LoginRequest, TokenResponse } from './types'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null)
  const [status, setStatus] = useState<AuthStatus>(() => (sessionStore.getRefreshToken() ? 'initializing' : 'unauthenticated'))
  const [restoreAttempt, setRestoreAttempt] = useState(0)

  useEffect(() => {
    if (!sessionStore.getRefreshToken()) {
      setStatus('unauthenticated')
      return
    }
    let active = true
    refreshSession()
      .then((response) => {
        if (!active) return
        if (response) {
          setUser(response.user)
          setStatus('authenticated')
        } else {
          setUser(null)
          setStatus('unauthenticated')
        }
      })
      .catch(() => {
        if (!active) return
        setStatus('unavailable')
      })
    return () => {
      active = false
    }
  }, [restoreAttempt])

  useEffect(() => {
    const expire = () => {
      sessionStore.clear()
      setUser(null)
      setStatus('unauthenticated')
    }
    setAuthEventHandlers({
      refresh: async () => (await refreshSession())?.accessToken ?? null,
      onSessionExpired: expire,
      onPasswordChangeRequired: () => setUser((current) => current && { ...current, mustChangePassword: true }),
    })
    const onStorage = () => {
      if (sessionStore.getAccessToken() && !sessionStore.getRefreshToken()) expire()
    }
    window.addEventListener('storage', onStorage)
    return () => {
      setAuthEventHandlers(null)
      window.removeEventListener('storage', onStorage)
    }
  }, [])

  const startSession = useCallback((response: TokenResponse): AuthUser => {
    sessionStore.setTokens(response)
    setUser(response.user)
    setStatus('authenticated')
    return response.user
  }, [])

  const login = useCallback(
    async (request: LoginRequest) => startSession(await authService.login(request)),
    [startSession],
  )

  const changePassword = useCallback(
    async (request: ChangePasswordRequest) => startSession(await authService.changePassword(request)),
    [startSession],
  )

  const reloadProfile = useCallback(async () => {
    const profile = await authService.me()
    setUser(profile)
    return profile
  }, [])

  const logout = useCallback(async () => {
    try {
      await revokeSessionOnServer()
    } finally {
      sessionStore.clear()
      setUser(null)
      setStatus('unauthenticated')
    }
  }, [])

  const retryRestore = useCallback(() => {
    setStatus('initializing')
    setRestoreAttempt((attempt) => attempt + 1)
  }, [])

  const value = useMemo<AuthContextValue>(
    () => ({ status, user, login, logout, changePassword, reloadProfile, retryRestore }),
    [status, user, login, logout, changePassword, reloadProfile, retryRestore],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}