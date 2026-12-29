import { KeyOutlined, LogoutOutlined, UserOutlined } from '@ant-design/icons'
import { Avatar, Button, Dropdown, Space, Tag, Typography, type MenuProps } from 'antd'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ROLE_LABELS, type Role } from '../../../features/auth/types'
import { useAuth } from '../../../features/auth/useAuth'
import { ROUTE_PATHS } from '../../../shared/config/paths'
import { getInitials } from '../../../shared/utils/initials'

function roleLabel(code: string): string {
  return ROLE_LABELS[code as Role] ?? code
}

/** Menu tài khoản chuẩn Ant Design Dropdown + Avatar + Tag vai trò. */
export function UserMenu() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [loggingOut, setLoggingOut] = useState(false)

  if (!user) {
    return (
      <Link to={ROUTE_PATHS.login}>
        <Button type="primary" size="small">Đăng nhập</Button>
      </Link>
    )
  }

  async function handleLogout() {
    if (loggingOut) return
    setLoggingOut(true)
    try {
      await logout()
    } finally {
      navigate(ROUTE_PATHS.login, { replace: true })
    }
  }

  const primaryRole = user.roles[0] ?? ''

  const items: MenuProps['items'] = [
    {
      key: 'header',
      disabled: true,
      label: (
        <div style={{ paddingBlock: 2 }}>
          <Typography.Text strong style={{ display: 'block' }}>{user.fullName}</Typography.Text>
          <Typography.Text type="secondary" style={{ fontSize: 12 }}>
            {user.username} · {user.roles.map(roleLabel).join(', ')}
          </Typography.Text>
        </div>
      ),
    },
    { type: 'divider' },
    {
      key: 'profile',
      icon: <UserOutlined />,
      label: 'Hồ sơ cá nhân',
      onClick: () => navigate(ROUTE_PATHS.profile),
    },
    {
      key: 'password',
      icon: <KeyOutlined />,
      label: 'Đổi mật khẩu',
      onClick: () => navigate(ROUTE_PATHS.changePassword),
    },
    { type: 'divider' },
    {
      key: 'logout',
      icon: <LogoutOutlined />,
      danger: true,
      disabled: loggingOut,
      label: loggingOut ? 'Đang đăng xuất...' : 'Đăng xuất',
      onClick: () => void handleLogout(),
    },
  ]

  return (
    <Dropdown menu={{ items }} trigger={['click']} placement="bottomRight">
      <Button
        type="text"
        aria-label={`Menu tài khoản: ${user.fullName}`}
        style={{ height: 40, paddingInline: 8, display: 'inline-flex', alignItems: 'center' }}
      >
        <Space size={8}>
          <Avatar size={28} style={{ backgroundColor: '#1677ff', fontSize: 12, fontWeight: 700 }}>
            {getInitials(user.fullName, user.username.slice(0, 1))}
          </Avatar>
          <span className="hidden lg:inline-block" style={{ textAlign: 'left', lineHeight: 1.2 }}>
            <Typography.Text strong style={{ display: 'block', fontSize: 13, maxWidth: 140 }} ellipsis>
              {user.fullName}
            </Typography.Text>
          </span>
          <Tag color={primaryRole === 'ADMIN' ? 'blue' : 'cyan'} className="hidden sm:inline-block" style={{ marginInlineEnd: 0 }}>
            {primaryRole}
          </Tag>
        </Space>
      </Button>
    </Dropdown>
  )
}
