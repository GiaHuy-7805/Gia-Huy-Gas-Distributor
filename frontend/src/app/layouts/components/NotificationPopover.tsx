import {
  BellOutlined,
  CalendarOutlined,
  CheckOutlined,
  ClockCircleOutlined,
  ExclamationCircleOutlined,
  InboxOutlined,
  QrcodeOutlined,
  ReloadOutlined,
} from '@ant-design/icons'
import { Badge, Button, Empty, Popover, Space, Spin, Tag, Typography, theme as antdTheme } from 'antd'
import { useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { useOptionalNotifications } from '../../../features/notifications/NotificationsProvider'
import { NOTIFICATION_KIND_LABELS, type AppNotification, type NotificationKind } from '../../../features/notifications/types'
import { ROUTE_PATHS } from '../../../shared/config/paths'
import { formatDateTime } from '../../../shared/utils/format'

const KIND_META: Record<NotificationKind, { icon: ReactNode; color: string }> = {
  DEBT_OVERDUE: { icon: <ExclamationCircleOutlined />, color: 'error' },
  DEBT_DUE: { icon: <CalendarOutlined />, color: 'warning' },
  DEBT_UPCOMING: { icon: <ClockCircleOutlined />, color: 'processing' },
  LOW_STOCK: { icon: <InboxOutlined />, color: 'warning' },
  PAYMENT_QR: { icon: <QrcodeOutlined />, color: 'success' },
}

export function NotificationPopover() {
  const navigate = useNavigate()
  const { token } = antdTheme.useToken()
  const [open, setOpen] = useState(false)
  const ctx = useOptionalNotifications()

  const status = ctx?.status ?? 'idle'
  const items = ctx?.items ?? []
  const unreadCount = ctx?.unreadCount ?? 0
  const reload = ctx?.reload ?? (() => undefined)
  const markRead = ctx?.markRead ?? (async () => undefined)
  const markAllRead = ctx?.markAllRead ?? (async () => undefined)
  const preview = items.slice(0, 8)

  const handleOpenItem = async (item: AppNotification) => {
    if (item.readAt === null) await markRead(item.id)
    setOpen(false)
    if (item.link) navigate(item.link)
  }

  const content = (
    <div style={{ width: 360, maxWidth: 'calc(100vw - 32px)' }}>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingBottom: 10,
          borderBottom: `1px solid ${token.colorBorderSecondary}`,
        }}
      >
        <Space size={6}>
          <Typography.Text strong>Thông báo</Typography.Text>
          {unreadCount > 0 ? <Tag color="blue">{unreadCount} mới</Tag> : null}
        </Space>
        <Space size={4}>
          <Button
            type="text"
            size="small"
            icon={<ReloadOutlined spin={status === 'loading'} />}
            onClick={reload}
            aria-label="Làm mới thông báo"
          />
          {unreadCount > 0 ? (
            <Button type="link" size="small" icon={<CheckOutlined />} onClick={() => void markAllRead()}>
              Đọc hết
            </Button>
          ) : null}
        </Space>
      </div>

      <div style={{ maxHeight: 360, overflowY: 'auto', paddingBlock: 6 }}>
        {status === 'loading' && items.length === 0 ? (
          <div style={{ textAlign: 'center', padding: 24 }}>
            <Spin />
          </div>
        ) : preview.length === 0 ? (
          <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Chưa có thông báo nào" style={{ marginBlock: 16 }} />
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            {preview.map((item) => {
              const meta = KIND_META[item.kind] ?? KIND_META.DEBT_DUE
              const unread = item.readAt === null
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => void handleOpenItem(item)}
                  style={{
                    width: '100%',
                    textAlign: 'left',
                    border: 0,
                    borderRadius: 8,
                    padding: '10px 10px',
                    background: unread ? token.colorPrimaryBg : 'transparent',
                    cursor: 'pointer',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
                    <Tag color={meta.color} icon={meta.icon} style={{ marginInlineEnd: 0 }}>
                      {NOTIFICATION_KIND_LABELS[item.kind] ?? item.title}
                    </Tag>
                    <Typography.Text type="secondary" style={{ fontSize: 11 }}>
                      {formatDateTime(item.createdAt)}
                    </Typography.Text>
                  </div>
                  <Typography.Paragraph
                    ellipsis={{ rows: 2 }}
                    style={{ marginBottom: 0, fontSize: 12, color: token.colorText }}
                  >
                    {item.message}
                  </Typography.Paragraph>
                </button>
              )
            })}
          </div>
        )}
      </div>

      <div
        style={{
          paddingTop: 10,
          borderTop: `1px solid ${token.colorBorderSecondary}`,
          textAlign: 'center',
        }}
      >
        <Button
          type="link"
          size="small"
          onClick={() => {
            setOpen(false)
            navigate(ROUTE_PATHS.notifications)
          }}
        >
          Xem tất cả thông báo ({items.length})
        </Button>
      </div>
    </div>
  )

  return (
    <Popover open={open} onOpenChange={setOpen} trigger="click" placement="bottomRight" content={content}>
      <Button
        type="text"
        aria-label={unreadCount > 0 ? `Thông báo (${unreadCount} chưa đọc)` : 'Thông báo'}
        icon={
          <Badge count={unreadCount} overflowCount={9} size="small" offset={[2, -2]}>
            <BellOutlined style={{ fontSize: 16 }} />
          </Badge>
        }
      />
    </Popover>
  )
}
