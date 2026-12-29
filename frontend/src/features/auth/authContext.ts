import { createContext } from 'react'
import type { AuthUser, ChangePasswordRequest, LoginRequest, Role } from './types'

export type AuthStatus = 'initializing' | 'unauthenticated' | 'authenticated' | 'unavailable'

export interface AuthContextValue {
  status: AuthStatus
  user: AuthUser | null
  login: (request: LoginRequest) => Promise<AuthUser>
  logout: () => Promise<void>
  changePassword: (request: ChangePasswordRequest) => Promise<AuthUser>
  reloadProfile: () => Promise<AuthUser>
  retryRestore: () => void
  previewRole?: Role | null
}

export const AuthContext = createContext<AuthContextValue | null>(null)