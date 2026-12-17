import { Loader2 } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { getErrorMessage, getFieldErrors } from '../../../shared/api/errors'
import { ApiError } from '../../../shared/api/ApiError'
import { ROUTE_PATHS } from '../../../shared/config/paths'
import { Alert, Button } from '../../../shared/ui'
import { getRedirectTarget } from '../authRouting'
import { AuthScreen } from '../components/AuthScreen'
import { PasswordField } from '../components/PasswordField'
import { PASSWORD_LIMITS, validateChangePassword, type ChangePasswordFieldErrors } from '../passwordRules'
import { AUTH_ERROR_CODES } from '../types'
import { useAuth } from '../useAuth'

const EMPTY = { currentPassword: '', newPassword: '', confirmPassword: '' }

/** Đổi mật khẩu (UC-01): bắt buộc khi `mustChangePassword`, hoặc tự nguyện. */
export function ChangePasswordPage() {
  const { user, changePassword, logout } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const [values, setValues] = useState(EMPTY)
  const [errors, setErrors] = useState<ChangePasswordFieldErrors>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [done, setDone] = useState(false)

  if (!user) return <Navigate to={ROUTE_PATHS.login} replace />
  const forced = user.mustChangePassword

  const field = (name: keyof typeof EMPTY) => ({
    id: name,
    value: values[name],
    onChange: (value: string) => setValues((current) => ({ ...current, [name]: value })),
    error: errors[name],
    disabled: submitting,
  })

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (submitting) return
    const invalid = validateChangePassword(values)
    setErrors(invalid)
    setFormError(null)
    if (Object.keys(invalid).length > 0) return

    setSubmitting(true)
    try {
      await changePassword({ currentPassword: values.currentPassword, newPassword: values.newPassword })
      setValues(EMPTY)
      if (forced) navigate(getRedirectTarget(location.state), { replace: true })
      else setDone(true)
    } catch (error) {
      const code = error instanceof ApiError ? error.code : ''
      const message = getErrorMessage(error)
      if (code === AUTH_ERROR_CODES.currentPasswordWrong) setErrors({ currentPassword: message })
      else if (code === AUTH_ERROR_CODES.weakPassword || code === AUTH_ERROR_CODES.passwordUnchanged) {
        setErrors({ newPassword: message })
      } else {
        const fields = getFieldErrors(error)
        setErrors({ currentPassword: fields.currentPassword, newPassword: fields.newPassword })
        setFormError(message)
      }
    } finally {
      setSubmitting(false)
    }
  }

  if (done) {
    return (
      <AuthScreen title="Đã đổi mật khẩu">
        <Alert variant="success">Mật khẩu mới đã có hiệu lực. Phiên đăng nhập trên các thiết bị khác đã bị thu hồi.</Alert>
        <Button asChild className="w-full">
          <Link to={ROUTE_PATHS.dashboard}>Về Dashboard</Link>
        </Button>
      </AuthScreen>
    )
  }

  return (
    <AuthScreen title="Đổi mật khẩu" description={`Tài khoản ${user.username}`}>
      {forced ? <Alert variant="warning">Bạn cần đổi mật khẩu ở lần đăng nhập đầu trước khi sử dụng hệ thống.</Alert> : null}
      {formError ? <Alert variant="destructive">{formError}</Alert> : null}
      <form className="space-y-4" onSubmit={handleSubmit} noValidate>
        <PasswordField {...field('currentPassword')} label="Mật khẩu hiện tại" autoComplete="current-password" />
        <PasswordField
          {...field('newPassword')}
          label="Mật khẩu mới"
          autoComplete="new-password"
          hint={`${PASSWORD_LIMITS.min}–${PASSWORD_LIMITS.max} ký tự, gồm cả chữ và số.`}
        />
        <PasswordField {...field('confirmPassword')} label="Nhập lại mật khẩu mới" autoComplete="new-password" />
        <Button type="submit" className="w-full" disabled={submitting}>
          {submitting ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
          Đổi mật khẩu
        </Button>
      </form>
      {forced ? (
        <Button variant="ghost" className="w-full" onClick={() => void logout()} disabled={submitting}>
          Đăng xuất
        </Button>
      ) : (
        <Button asChild variant="ghost" className="w-full">
          <Link to={ROUTE_PATHS.dashboard}>Về Dashboard</Link>
        </Button>
      )}
    </AuthScreen>
  )
}
