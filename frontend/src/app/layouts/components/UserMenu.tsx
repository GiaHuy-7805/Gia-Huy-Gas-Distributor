import { KeyRound, Loader2, LogOut, UserRound } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../../../features/auth/useAuth'
import { ROLE_LABELS, type Role } from '../../../features/auth/types'
import { Popover } from '../../../shared/components/Popover'
import { ROUTE_PATHS } from '../../../shared/config/paths'
import { Badge } from '../../../shared/ui'
import { getInitials } from '../../../shared/utils/initials'

const itemClass =
  'flex w-full items-center gap-3 rounded-md px-3 py-2 text-left text-sm font-medium transition-colors duration-fast hover:bg-muted'

function roleLabel(code: string): string {
  return ROLE_LABELS[code as Role] ?? code
}

/** Avatar, tên, vai trò và menu tài khoản: hồ sơ, đổi mật khẩu, đăng xuất. */
export function UserMenu() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [loggingOut, setLoggingOut] = useState(false)

  if (!user) {
    return <Link to={ROUTE_PATHS.login} className="text-sm font-semibold text-primary hover:underline">Đăng nhập</Link>
  }

  async function handleLogout() {
    if (loggingOut) return
    setLoggingOut(true)
    try {
      // Gọi authService (mock hoặc API) để thu hồi refresh token, rồi xóa phiên cục bộ.
      await logout()
    } finally {
      navigate(ROUTE_PATHS.login, { replace: true })
    }
  }

  const primaryRole = user.roles[0] ?? ''
  const roleText = user.roles.map(roleLabel).join(', ')

  return (
    <Popover
      label={`Menu tài khoản: ${user.fullName}`}
      triggerClassName="flex items-center gap-2 rounded-xl p-0.5 transition-colors duration-fast hover:bg-muted sm:p-1 sm:pr-2"
      panelClassName="sm:w-72"
      trigger={
        <>
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground" aria-hidden="true">
            {getInitials(user.fullName, user.username.slice(0, 1))}
          </span>
          <span className="hidden min-w-0 text-left leading-tight lg:block">
            <span className="block max-w-[10rem] truncate text-sm font-semibold">{user.fullName}</span>
            <span className="block text-xs text-muted-foreground">{roleLabel(primaryRole)}</span>
          </span>
          <Badge variant="secondary" className="hidden sm:inline-flex">{primaryRole}</Badge>
        </>
      }
    >
      {({ close }) => (
        <>
          <div className="border-b px-4 py-3">
            <p className="truncate text-sm font-semibold">{user.fullName}</p>
            <p className="truncate text-xs text-muted-foreground">{user.username} · {roleText}</p>
          </div>
          <div className="space-y-0.5 p-1.5">
            <Link to={ROUTE_PATHS.profile} onClick={close} className={itemClass}>
              <UserRound className="h-4 w-4" aria-hidden="true" />
              Hồ sơ
            </Link>
            <Link to={ROUTE_PATHS.changePassword} onClick={close} className={itemClass}>
              <KeyRound className="h-4 w-4" aria-hidden="true" />
              Đổi mật khẩu
            </Link>
            <button type="button" onClick={handleLogout} disabled={loggingOut} className={`${itemClass} text-destructive disabled:opacity-60`}>
              {loggingOut ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <LogOut className="h-4 w-4" aria-hidden="true" />}
              {loggingOut ? 'Đang đăng xuất...' : 'Đăng xuất'}
            </button>
          </div>
        </>
      )}
    </Popover>
  )
}
