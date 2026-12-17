import type { ReactNode } from 'react'
import { Outlet } from 'react-router-dom'
import { env } from '../../../shared/config/env'
import { ForbiddenPage } from '../../errors/pages/ForbiddenPage'
import { hasAnyPermission, hasAnyRole } from '../permissions'
import type { Role } from '../types'
import { useAuth } from '../useAuth'

interface RequireAccessProps {
  /** Người dùng phải có ÍT NHẤT MỘT trong các vai trò này (nếu khai báo). */
  roles?: readonly Role[]
  /** Và có ÍT NHẤT MỘT trong các mã quyền này (nếu khai báo). Mã quyền do backend cấp. */
  permissions?: readonly string[]
  children?: ReactNode
}

/** Chặn theo vai trò và/hoặc quyền, hiện trang 403 trong khung ứng dụng. Backend vẫn kiểm tra thật. */
export function RequireAccess({ roles, permissions, children }: RequireAccessProps) {
  const { user } = useAuth()

  if (env.enforceRouteGuard) {
    const roleAllowed = !roles || hasAnyRole(user, roles)
    const permissionAllowed = !permissions || hasAnyPermission(user, permissions)
    if (!roleAllowed || !permissionAllowed) return <ForbiddenPage variant="embedded" />
  }

  return children ?? <Outlet />
}
