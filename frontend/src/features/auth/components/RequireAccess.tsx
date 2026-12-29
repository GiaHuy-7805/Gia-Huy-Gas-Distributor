import type { ReactNode } from 'react'
import { Outlet } from 'react-router-dom'
import { env } from '../../../shared/config/env'
import { ForbiddenPage } from '../../errors/pages/ForbiddenPage'
import { hasAnyPermission, hasAnyRole } from '../permissions'
import type { Role } from '../types'
import { useAuth } from '../useAuth'

interface RequireAccessProps {
  roles?: readonly Role[]
  permissions?: readonly string[]
  children?: ReactNode
}

export function RequireAccess({ roles, permissions, children }: RequireAccessProps) {
  const { user } = useAuth()

  if (env.enforceRouteGuard) {
    const roleAllowed = !roles || hasAnyRole(user, roles)
    const permissionAllowed = !permissions || hasAnyPermission(user, permissions)
    if (!roleAllowed || !permissionAllowed) return <ForbiddenPage variant="embedded" />
  }

  return children ?? <Outlet />
}
