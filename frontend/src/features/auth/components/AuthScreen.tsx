import { Card, Space, Typography, theme as antdTheme } from 'antd'
import type { ReactNode } from 'react'
import { ThemeToggle } from '../../../shared/theme/ThemeToggle'

/** Khung đăng nhập & đổi mật khẩu chuẩn Ant Design Pro (tối giản, sạch sẽ, hỗ trợ Light/Dark). */
export function AuthScreen({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  const { token } = antdTheme.useToken()

  return (
    <main
      style={{
        minHeight: '100vh',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 20,
        background: token.colorBgLayout,
        position: 'relative',
      }}
    >
      <div style={{ position: 'fixed', top: 16, right: 16 }}>
        <ThemeToggle />
      </div>

      <div style={{ width: '100%', maxWidth: 420 }}>
        <div style={{ textAlign: 'center', marginBottom: 24 }}>
          <Space align="center" size={12} style={{ justifyContent: 'center', marginBottom: 8 }}>
            <img
              src="/images/logo-giahuy.png"
              alt="Gia Huy Gas"
              style={{ width: 42, height: 42, objectFit: 'contain' }}
            />
            <Typography.Title level={2} style={{ margin: 0, letterSpacing: '-0.02em' }}>
              Gia Huy Gas
            </Typography.Title>
          </Space>
          <Typography.Text type="secondary" style={{ display: 'block', fontSize: 13 }}>
            Hệ thống quản lý &amp; vận hành phân phối Đại lý Gas Gia Huy
          </Typography.Text>
        </div>

        <Card
          styles={{ body: { padding: '28px 28px 24px' } }}
          style={{
            borderRadius: 12,
            boxShadow: '0 6px 24px rgba(0, 0, 0, 0.06)',
          }}
        >
          <div style={{ marginBottom: 20 }}>
            <Typography.Title level={4} style={{ margin: 0 }}>
              {title}
            </Typography.Title>
            {description ? (
              <Typography.Text type="secondary" style={{ display: 'block', marginTop: 4, fontSize: 13 }}>
                {description}
              </Typography.Text>
            ) : null}
          </div>
          {children}
        </Card>
      </div>
    </main>
  )
}
