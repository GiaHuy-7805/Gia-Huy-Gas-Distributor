import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { env } from '../../../shared/config/env'
import { ROUTE_PATHS } from '../../../shared/config/paths'
import { LoadingScreen } from '../../../shared/components/StatusPages'
import { ConnectionErrorPage } from '../../errors/pages/ConnectionErrorPage'
import { decideGuard } from '../authRouting'
import { useAuth } from '../useAuth'

/**
 * Route guard theo `decideGuard`. Tắt được bằng `VITE_ENFORCE_ROUTE_GUARD=false` để xem trước giao diện.
 * Đây là tiện ích UX, không phải bảo mật: backend luôn kiểm tra token và quyền.
 */
export function RequireAuth() {
  const { status, user, retryRestore } = useAuth()
  const location = useLocation()

  if (env.enforceRouteGuard && status === 'unavailable') {
    return <ConnectionErrorPage onRetry={retryRestore} hideDashboardLink />
  }

  const decision = decideGuard(status, user, location.pathname, env.enforceRouteGuard)
  if (decision === 'wait') return <LoadingScreen label="Đang khôi phục phiên đăng nhập…" />
  if (decision === 'login') return <Navigate to={ROUTE_PATHS.login} replace state={{ from: location }} />
  if (decision === 'change-password') {
    return <Navigate to={ROUTE_PATHS.changePassword} replace state={{ from: location }} />
  }
  return <Outlet />
}
