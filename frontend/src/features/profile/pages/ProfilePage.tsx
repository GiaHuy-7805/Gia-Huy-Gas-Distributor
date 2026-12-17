import { KeyRound, Loader2, LogOut, RefreshCw, ShieldCheck, UserRound } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { getErrorMessage } from '../../../shared/api/errors'
import { ROUTE_PATHS } from '../../../shared/config/paths'
import { Badge, Button, Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../../shared/ui'
import { ROLE_LABELS, ROLES, type Role } from '../../auth/types'
import { useAuth } from '../../auth/useAuth'

const knownRoles: readonly string[] = ROLES
const roleLabel = (role: string) => (knownRoles.includes(role) ? ROLE_LABELS[role as Role] : role)

/** Nhóm mã quyền theo tiền tố (USER_READ → USER) để dễ đọc; mã do backend cấp, không đổi tên ở frontend. */
function groupPermissions(permissions: readonly string[]): [string, string[]][] {
  const groups = new Map<string, string[]>()
  for (const code of [...permissions].sort()) {
    const group = code.split('_')[0]
    groups.set(group, [...(groups.get(group) ?? []), code])
  }
  return [...groups.entries()]
}

/** Hồ sơ tài khoản của chính người đang đăng nhập (dữ liệu từ /api/auth/me). */
export function ProfilePage() {
  const { user, reloadProfile, logout } = useAuth()
  const navigate = useNavigate()
  const [reloading, setReloading] = useState(false)
  const [reloadError, setReloadError] = useState<string | null>(null)
  const [reloadedAt, setReloadedAt] = useState(false)
  const groups = useMemo(() => groupPermissions(user?.permissions ?? []), [user?.permissions])

  if (!user) return null

  const handleReload = async () => {
    setReloading(true)
    setReloadError(null)
    setReloadedAt(false)
    try {
      await reloadProfile()
      setReloadedAt(true)
    } catch (error) {
      setReloadError(getErrorMessage(error))
    } finally {
      setReloading(false)
    }
  }

  const handleLogout = async () => {
    await logout()
    navigate(ROUTE_PATHS.login, { replace: true })
  }

  return (
    <div className="space-y-4">
      <header className="space-y-1">
        <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
          <UserRound className="h-6 w-6 text-primary" aria-hidden="true" /> Hồ sơ tài khoản
        </h1>
        <p className="text-sm text-muted-foreground">Thông tin đăng nhập và quyền của bạn trong hệ thống.</p>
      </header>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
        <Card>
          <CardHeader>
            <CardTitle>Thông tin</CardTitle>
            <CardDescription>Hồ sơ nhân viên (số điện thoại, ngày vào làm) do chủ cửa hàng quản lý.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <dl className="grid gap-3 text-sm sm:grid-cols-[8rem_1fr]">
              <dt className="font-semibold text-muted-foreground">Họ tên</dt>
              <dd className="font-semibold">{user.fullName}</dd>
              <dt className="font-semibold text-muted-foreground">Tên đăng nhập</dt>
              <dd className="font-mono">{user.username}</dd>
              <dt className="font-semibold text-muted-foreground">Vai trò</dt>
              <dd className="flex flex-wrap gap-1.5">
                {user.roles.map((role) => (
                  <Badge key={role} variant="default">{roleLabel(role)} <span className="font-mono text-[11px]">({role})</span></Badge>
                ))}
              </dd>
              <dt className="font-semibold text-muted-foreground">Mật khẩu</dt>
              <dd>{user.mustChangePassword ? <Badge variant="warning">Cần đổi mật khẩu</Badge> : 'Đang dùng bình thường'}</dd>
            </dl>

            <div className="flex flex-wrap gap-2 border-t pt-4">
              <Button asChild>
                <Link to={ROUTE_PATHS.changePassword}><KeyRound className="h-4 w-4" aria-hidden="true" /> Đổi mật khẩu</Link>
              </Button>
              <Button variant="outline" onClick={() => void handleReload()} disabled={reloading}>
                {reloading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <RefreshCw className="h-4 w-4" aria-hidden="true" />}
                Tải lại thông tin
              </Button>
              <Button variant="outline" onClick={() => void handleLogout()}>
                <LogOut className="h-4 w-4" aria-hidden="true" /> Đăng xuất
              </Button>
            </div>
            {reloadError ? <p role="alert" className="text-sm font-medium text-destructive">{reloadError}</p> : null}
            {reloadedAt ? <p role="status" className="text-sm text-success">Đã cập nhật thông tin mới nhất từ máy chủ.</p> : null}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-primary" aria-hidden="true" /> Quyền ({user.permissions.length})</CardTitle>
            <CardDescription>Mã quyền do hệ thống cấp theo vai trò. Quyền thật luôn được máy chủ kiểm tra.</CardDescription>
          </CardHeader>
          <CardContent>
            {groups.length === 0 ? (
              <p className="text-sm text-muted-foreground">Tài khoản chưa được cấp quyền nào.</p>
            ) : (
              <ul className="space-y-3">
                {groups.map(([group, codes]) => (
                  <li key={group} className="space-y-1.5">
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{group}</p>
                    <div className="flex flex-wrap gap-1.5">
                      {codes.map((code) => <Badge key={code} variant="secondary" className="font-mono text-[11px]">{code}</Badge>)}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
