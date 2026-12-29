import { ROUTE_PATHS } from '../../shared/config/paths'
import type { AuthStatus } from './authContext'
import type { AuthUser } from './types'

export type GuardDecision = 'allow' | 'wait' | 'login' | 'change-password'

export function decideGuard(status: AuthStatus, user: AuthUser | null, pathname: string, enforce: boolean): GuardDecision {
  if (!enforce) return 'allow'
  if (status === 'initializing') return 'wait'
  if (status !== 'authenticated' || !user) return 'login'
  if (user.mustChangePassword && pathname !== ROUTE_PATHS.changePassword) return 'change-password'
  return 'allow'
}

export function getRedirectTarget(state: unknown): string {
  const from = (state as { from?: { pathname?: unknown; search?: unknown; hash?: unknown } } | null)?.from
  const pathname = typeof from?.pathname === 'string' ? from.pathname : ''
  if (!pathname.startsWith('/') || pathname.startsWith('//')) return ROUTE_PATHS.dashboard
  if (pathname === ROUTE_PATHS.login || pathname === ROUTE_PATHS.changePassword) return ROUTE_PATHS.dashboard
  const search = typeof from?.search === 'string' ? from.search : ''
  const hash = typeof from?.hash === 'string' ? from.hash : ''
  return `${pathname}${search}${hash}`
}

export function getPostLoginTarget(user: AuthUser, state: unknown): string {
  return user.mustChangePassword ? ROUTE_PATHS.changePassword : getRedirectTarget(state)
}
