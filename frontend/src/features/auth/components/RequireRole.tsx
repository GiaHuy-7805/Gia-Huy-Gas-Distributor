import type { ReactNode } from 'react'
import { Outlet } from 'react-router-dom'
import { env } from '../../../shared/config/env'
import { ForbiddenPage } from '../../../shared/components/StatusPages'
import { hasAnyRole } from '../permissions'
import type { Role } from '../types'
import { useAuth } from '../useAuth'

interface RequireRoleProps {
  roles: readonly Role[]
  children?: ReactNode
}

/** Chặn theo vai trò ở giao diện (hiện trang 403). Chỉ hoạt động khi bật route guard. */
export function RequireRole({ roles, children }: RequireRoleProps) {
  const { user } = useAuth()

  if (env.enforceRouteGuard && !hasAnyRole(user, roles)) return <ForbiddenPage />

  return children ?? <Outlet />
}
