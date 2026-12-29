import { ArrowRight, Loader2, User } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { getErrorMessage, getFieldErrors } from '../../../shared/api/errors'
import { LoadingScreen } from '../../../shared/components/StatusPages'
import { Alert, Button, Input, Label } from '../../../shared/ui'
import { getPostLoginTarget } from '../authRouting'
import { AuthScreen } from '../components/AuthScreen'
import { PasswordField } from '../components/PasswordField'
import { useAuth } from '../useAuth'

/** WF-01 · Đăng nhập. */
export function LoginPage() {
  const { status, user, login } = useAuth()
  const location = useLocation()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState<{ username?: string; password?: string }>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  if (status === 'initializing') return <LoadingScreen label="Đang khôi phục phiên đăng nhập…" />
  // Đã có phiên (vừa đăng nhập xong hoặc gõ /login): đi tiếp.
  if (status === 'authenticated' && user) return <Navigate to={getPostLoginTarget(user, location.state)} replace />

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (submitting) return
    const next = {
      username: username.trim() ? undefined : 'Vui lòng nhập tên đăng nhập',
      password: password ? undefined : 'Vui lòng nhập mật khẩu',
    }
    setErrors(next)
    setFormError(null)
    if (next.username || next.password) return

    setSubmitting(true)
    try {
      await login({ username: username.trim(), password })
    } catch (error) {
      const fields = getFieldErrors(error)
      setErrors({ username: fields.username, password: fields.password })
      setFormError(getErrorMessage(error))
      setSubmitting(false)
    }
  }

  return (
    <AuthScreen
      title="Đăng nhập"
      description="Nhập tài khoản quản trị để truy cập hệ thống điều hành đại lý."
    >
      {formError ? <Alert variant="destructive">{formError}</Alert> : null}
      <form className="space-y-4" onSubmit={handleSubmit} noValidate>
        <div className="space-y-1.5">
          <Label htmlFor="username" className="text-xs font-semibold text-foreground/90">Tên đăng nhập</Label>
          <div className="relative">
            <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <Input
              id="username"
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              placeholder="Nhập tên đăng nhập"
              autoComplete="username"
              autoCapitalize="none"
              autoFocus
              disabled={submitting}
              aria-invalid={errors.username ? true : undefined}
              aria-describedby={errors.username ? 'username-error' : undefined}
              className="h-11 rounded-xl pl-10"
            />
          </div>
          {errors.username ? (
            <p id="username-error" role="alert" className="text-xs font-medium text-destructive">{errors.username}</p>
          ) : null}
        </div>
        <PasswordField
          id="password"
          label="Mật khẩu"
          value={password}
          onChange={setPassword}
          placeholder="Nhập mật khẩu"
          withLeadingIcon
          autoComplete="current-password"
          error={errors.password}
          disabled={submitting}
        />
        <Button type="submit" className="mt-1 h-11 w-full rounded-xl text-sm font-semibold shadow-sm" disabled={submitting}>
          {submitting ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : null}
          <span>Đăng nhập</span>
          {!submitting ? <ArrowRight className="h-4 w-4" aria-hidden="true" /> : null}
        </Button>
      </form>
    </AuthScreen>
  )
}
