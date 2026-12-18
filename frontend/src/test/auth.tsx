import { render } from '@testing-library/react'
import type { ReactNode } from 'react'
import { MemoryRouter, Routes, useLocation } from 'react-router-dom'
import { AuthContext, type AuthContextValue } from '../features/auth/authContext'
import type { AuthUser } from '../features/auth/types'

export function makeUser(overrides: Partial<AuthUser> = {}): AuthUser {
  return {
    id: 'u-1',
    username: 'tester',
    fullName: 'Người Thử',
    roles: ['MANAGER'],
    permissions: ['ORDER_READ'],
    mustChangePassword: false,
    ...overrides,
  }
}

export function makeAuth(overrides: Partial<AuthContextValue> = {}): AuthContextValue {
  const user = overrides.user === undefined ? null : overrides.user
  return {
    status: user ? 'authenticated' : 'unauthenticated',
    user,
    login: async () => makeUser(),
    logout: async () => undefined,
    changePassword: async () => makeUser(),
    reloadProfile: async () => makeUser(),
    retryRestore: () => undefined,
    ...overrides,
  }
}

/** Hiện đường dẫn hiện tại để test kiểm tra việc chuyển hướng. */
export function LocationProbe() {
  const location = useLocation()
  return <p data-testid="location">{location.pathname}</p>
}

export function renderRoutes(auth: AuthContextValue, initialPath: string, routes: ReactNode) {
  return render(
    <AuthContext.Provider value={auth}>
      <MemoryRouter initialEntries={[initialPath]}>
        <LocationProbe />
        <Routes>{routes}</Routes>
      </MemoryRouter>
    </AuthContext.Provider>,
  )
}
