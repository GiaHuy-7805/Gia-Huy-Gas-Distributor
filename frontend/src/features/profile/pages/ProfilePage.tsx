import { KeyOutlined, LogoutOutlined, ReloadOutlined, SafetyCertificateOutlined } from '@ant-design/icons'
import { Alert, Button, Card, Col, Descriptions, Row, Space, Tag, Typography } from 'antd'
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { getErrorMessage } from '../../../shared/api/errors'
import { ROUTE_PATHS } from '../../../shared/config/paths'
import { ROLE_LABELS, ROLES, type Role } from '../../auth/types'
import { useAuth } from '../../auth/useAuth'

const knownRoles: readonly string[] = ROLES
const roleLabel = (role: string) => (knownRoles.includes(role) ? ROLE_LABELS[role as Role] : role)

function groupPermissions(permissions: readonly string[]): [string, string[]][] {
  const groups = new Map<string, string[]>()
  for (const code of [...permissions].sort()) {
    const group = code.split('_')[0]
    groups.set(group, [...(groups.get(group) ?? []), code])
  }
  return [...groups.entries()]
}

/** Hồ sơ tài khoản chuẩn Ant Design Pro Descriptions + Card. */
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
    <Space orientation="vertical" size={16} style={{ width: '100%' }}>
      <div>
        <Typography.Title level={3} style={{ margin: 0 }}>Hồ sơ tài khoản</Typography.Title>
        <Typography.Text type="secondary">Thông tin phiên đăng nhập và danh sách phân quyền hiện hành.</Typography.Text>
      </div>

      <Row gutter={[16, 16]}>
        <Col xs={24} lg={10}>
          <Card title="Thông tin cá nhân">
            <Descriptions column={1} size="small" bordered>
              <Descriptions.Item label="Họ tên"><Typography.Text strong>{user.fullName}</Typography.Text></Descriptions.Item>
              <Descriptions.Item label="Tên đăng nhập"><Typography.Text code>{user.username}</Typography.Text></Descriptions.Item>
              <Descriptions.Item label="Vai trò">
                <Space wrap>
                  {user.roles.map((role) => (
                    <Tag key={role} color="blue">{roleLabel(role)} ({role})</Tag>
                  ))}
                </Space>
              </Descriptions.Item>
              <Descriptions.Item label="Mật khẩu">
                {user.mustChangePassword ? <Tag color="warning">Cần đổi mật khẩu</Tag> : <Tag color="success">Đang dùng bình thường</Tag>}
              </Descriptions.Item>
            </Descriptions>

            {reloadError ? <Alert type="error" showIcon title={reloadError} style={{ marginTop: 14 }} /> : null}
            {reloadedAt ? <Alert type="success" showIcon title="Đã đồng bộ lại thông tin tài khoản mới nhất." style={{ marginTop: 14 }} /> : null}

            <Space wrap style={{ marginTop: 16 }}>
              <Button type="primary" icon={<KeyOutlined />} onClick={() => navigate(ROUTE_PATHS.changePassword)}>
                Đổi mật khẩu
              </Button>
              <Button icon={<ReloadOutlined spin={reloading} />} loading={reloading} onClick={() => void handleReload()}>
                Tải lại thông tin
              </Button>
              <Button danger icon={<LogoutOutlined />} onClick={() => void handleLogout()}>
                Đăng xuất
              </Button>
            </Space>
          </Card>
        </Col>

        <Col xs={24} lg={14}>
          <Card
            title={
              <Space>
                <SafetyCertificateOutlined style={{ color: '#1677ff' }} />
                <span>Quyền hạn được cấp ({user.permissions.length})</span>
              </Space>
            }
          >
            <Space orientation="vertical" size={12} style={{ width: '100%' }}>
              {groups.map(([group, codes]) => (
                <div key={group}>
                  <Typography.Text strong style={{ display: 'block', marginBottom: 6, fontSize: 12 }}>
                    {group}
                  </Typography.Text>
                  <Space size={[6, 6]} wrap>
                    {codes.map((code) => (
                      <Tag key={code} style={{ fontFamily: 'var(--font-mono)', fontSize: 11 }}>{code}</Tag>
                    ))}
                  </Space>
                </div>
              ))}
            </Space>
          </Card>
        </Col>
      </Row>
    </Space>
  )
}
