import { ROUTE_PATHS } from '../../shared/config/paths'

/**
 * Trang quay lại sau khi đăng nhập/đổi mật khẩu, lấy từ `location.state.from` do RequireAuth đặt.
 * Chỉ chấp nhận đường dẫn nội bộ (bắt đầu bằng một dấu `/`) và không quay lại trang đăng nhập.
 */
export function resolveReturnPath(state: unknown): string {
  if (typeof state !== 'object' || state === null || !('from' in state)) return ROUTE_PATHS.dashboard
  const from = (state as { from: unknown }).from
  if (typeof from !== 'object' || from === null) return ROUTE_PATHS.dashboard
  const { pathname, search } = from as { pathname?: unknown; search?: unknown }
  if (typeof pathname !== 'string' || !pathname.startsWith('/') || pathname.startsWith('//')) return ROUTE_PATHS.dashboard
  if (pathname === ROUTE_PATHS.login || pathname === ROUTE_PATHS.changePassword) return ROUTE_PATHS.dashboard
  return `${pathname}${typeof search === 'string' ? search : ''}`
}
