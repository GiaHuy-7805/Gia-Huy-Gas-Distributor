import { LockOutlined, UserOutlined } from '@ant-design/icons'
import { Alert, Button, Form, Input } from 'antd'
import { useState } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { getErrorMessage, getFieldErrors } from '../../../shared/api/errors'
import { LoadingScreen } from '../../../shared/components/StatusPages'
import { getPostLoginTarget } from '../authRouting'
import { AuthScreen } from '../components/AuthScreen'
import { useAuth } from '../useAuth'

/** WF-01 · Đăng nhập chuẩn Ant Design Pro Form. */
export function LoginPage() {
  const { status, user, login } = useAuth()
  const location = useLocation()
  const [form] = Form.useForm<{ username: string; password: string }>()
  const [formError, setFormError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  if (status === 'initializing') return <LoadingScreen label="Đang khôi phục phiên đăng nhập…" />
  if (status === 'authenticated' && user) return <Navigate to={getPostLoginTarget(user, location.state)} replace />

  async function handleFinish(values: { username: string; password: string }) {
    if (submitting) return
    setFormError(null)
    setSubmitting(true)
    try {
      await login({ username: values.username.trim(), password: values.password })
    } catch (error) {
      const fields = getFieldErrors(error)
      if (fields.username || fields.password) {
        form.setFields([
          ...(fields.username ? [{ name: 'username' as const, errors: [fields.username] }] : []),
          ...(fields.password ? [{ name: 'password' as const, errors: [fields.password] }] : []),
        ])
      }
      setFormError(getErrorMessage(error))
      setSubmitting(false)
    }
  }

  return (
    <AuthScreen
      title="Đăng nhập"
      description="Nhập tài khoản quản trị để truy cập hệ thống điều hành đại lý."
    >
      {formError ? (
        <Alert type="error" showIcon title={formError} style={{ marginBottom: 16 }} />
      ) : null}

      <Form
        form={form}
        layout="vertical"
        size="large"
        requiredMark={false}
        onFinish={(values) => void handleFinish(values)}
      >
        <Form.Item
          name="username"
          label="Tên đăng nhập"
          rules={[{ required: true, whitespace: true, message: 'Vui lòng nhập tên đăng nhập' }]}
        >
          <Input
            id="username"
            prefix={<UserOutlined style={{ opacity: 0.5 }} />}
            placeholder="Nhập tên đăng nhập"
            autoComplete="username"
            autoCapitalize="none"
            autoFocus
            disabled={submitting}
          />
        </Form.Item>

        <Form.Item
          name="password"
          label="Mật khẩu"
          rules={[{ required: true, message: 'Vui lòng nhập mật khẩu' }]}
        >
          <Input.Password
            id="password"
            prefix={<LockOutlined style={{ opacity: 0.5 }} />}
            placeholder="Nhập mật khẩu"
            autoComplete="current-password"
            disabled={submitting}
          />
        </Form.Item>

        <Form.Item style={{ marginBottom: 0, marginTop: 8 }}>
          <Button type="primary" htmlType="submit" block loading={submitting}>
            Đăng nhập
          </Button>
        </Form.Item>
      </Form>
    </AuthScreen>
  )
}
