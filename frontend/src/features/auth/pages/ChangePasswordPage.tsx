import { LockOutlined } from '@ant-design/icons'
import { Alert, Button, Form, Input, Result, Space } from 'antd'
import { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { ApiError } from '../../../shared/api/ApiError'
import { getErrorMessage, getFieldErrors } from '../../../shared/api/errors'
import { ROUTE_PATHS } from '../../../shared/config/paths'
import { getRedirectTarget } from '../authRouting'
import { AuthScreen } from '../components/AuthScreen'
import { PASSWORD_LIMITS, validateChangePassword } from '../passwordRules'
import { AUTH_ERROR_CODES } from '../types'
import { useAuth } from '../useAuth'

interface ChangePasswordValues {
  currentPassword: string
  newPassword: string
  confirmPassword: string
}

export function ChangePasswordPage() {
  const { user, changePassword, logout } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const [form] = Form.useForm<ChangePasswordValues>()
  const [formError, setFormError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [done, setDone] = useState(false)

  if (!user) return <Navigate to={ROUTE_PATHS.login} replace />
  const forced = user.mustChangePassword

  async function handleFinish(values: Partial<ChangePasswordValues>) {
    if (submitting) return
    const normalized: ChangePasswordValues = {
      currentPassword: values.currentPassword ?? '',
      newPassword: values.newPassword ?? '',
      confirmPassword: values.confirmPassword ?? '',
    }
    const invalid = validateChangePassword(normalized)
    setFormError(null)
    if (Object.keys(invalid).length > 0) {
      form.setFields(
        Object.entries(invalid)
          .filter(([, msg]) => Boolean(msg))
          .map(([name, msg]) => ({ name: name as keyof ChangePasswordValues, errors: [msg as string] })),
      )
      return
    }

    setSubmitting(true)
    try {
      await changePassword({ currentPassword: normalized.currentPassword, newPassword: normalized.newPassword })
      form.resetFields()
      if (forced) navigate(getRedirectTarget(location.state), { replace: true })
      else setDone(true)
    } catch (error) {
      const code = error instanceof ApiError ? error.code : ''
      const message = getErrorMessage(error)
      if (code === AUTH_ERROR_CODES.currentPasswordWrong) {
        form.setFields([{ name: 'currentPassword', errors: [message] }])
      } else if (code === AUTH_ERROR_CODES.weakPassword || code === AUTH_ERROR_CODES.passwordUnchanged) {
        form.setFields([{ name: 'newPassword', errors: [message] }])
      } else {
        const fields = getFieldErrors(error)
        form.setFields([
          ...(fields.currentPassword ? [{ name: 'currentPassword' as const, errors: [fields.currentPassword] }] : []),
          ...(fields.newPassword ? [{ name: 'newPassword' as const, errors: [fields.newPassword] }] : []),
        ])
        setFormError(message)
      }
    } finally {
      setSubmitting(false)
    }
  }

  if (done) {
    return (
      <AuthScreen title="Đã đổi mật khẩu">
        <Result
          status="success"
          title="Đổi mật khẩu thành công"
          subTitle="Mật khẩu mới đã có hiệu lực. Phiên đăng nhập trên các thiết bị khác đã bị thu hồi."
          extra={
            <Link to={ROUTE_PATHS.dashboard}>
              <Button type="primary" block>Về Dashboard</Button>
            </Link>
          }
          style={{ paddingBlock: 8 }}
        />
      </AuthScreen>
    )
  }

  return (
    <AuthScreen title="Đổi mật khẩu" description={`Tài khoản ${user.username}`}>
      <Space orientation="vertical" size={14} style={{ width: '100%' }}>
        {forced ? (
          <Alert
            type="warning"
            showIcon
            title="Bạn cần đổi mật khẩu ở lần đăng nhập đầu trước khi sử dụng hệ thống."
          />
        ) : null}
        {formError ? <Alert type="error" showIcon title={formError} /> : null}

        <Form
          form={form}
          layout="vertical"
          size="large"
          requiredMark={false}
          initialValues={{ currentPassword: '', newPassword: '', confirmPassword: '' }}
          onFinish={(values) => void handleFinish(values)}
        >
          <Form.Item name="currentPassword" label="Mật khẩu hiện tại">
            <Input.Password prefix={<LockOutlined style={{ opacity: 0.5 }} />} autoComplete="current-password" disabled={submitting} />
          </Form.Item>

          <Form.Item
            name="newPassword"
            label="Mật khẩu mới"
            extra={`${PASSWORD_LIMITS.min}–${PASSWORD_LIMITS.max} ký tự, gồm cả chữ và số.`}
          >
            <Input.Password prefix={<LockOutlined style={{ opacity: 0.5 }} />} autoComplete="new-password" disabled={submitting} />
          </Form.Item>

          <Form.Item name="confirmPassword" label="Nhập lại mật khẩu mới">
            <Input.Password prefix={<LockOutlined style={{ opacity: 0.5 }} />} autoComplete="new-password" disabled={submitting} />
          </Form.Item>

          <Form.Item style={{ marginBottom: 8 }}>
            <Button type="primary" htmlType="submit" block loading={submitting}>
              Đổi mật khẩu
            </Button>
          </Form.Item>
        </Form>

        {forced ? (
          <Button type="text" block onClick={() => void logout()} disabled={submitting}>
            Đăng xuất
          </Button>
        ) : (
          <Link to={ROUTE_PATHS.dashboard}>
            <Button type="text" block>Về Dashboard</Button>
          </Link>
        )}
      </Space>
    </AuthScreen>
  )
}
