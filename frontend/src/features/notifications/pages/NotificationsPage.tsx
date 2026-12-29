import {
  CheckOutlined,
  ClockCircleOutlined,
  ExclamationCircleOutlined,
  InboxOutlined,
  QrcodeOutlined,
  ReloadOutlined,
} from '@ant-design/icons'
import { Alert, Button, Card, Empty, Segmented, Select, Space, Spin, Tag, Typography, theme as antdTheme } from 'antd'
import { useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { getErrorMessage } from '../../../shared/api/errors'
import { formatDateTime } from '../../../shared/utils/format'
import { useNotifications } from '../NotificationsProvider'
import { NOTIFICATION_CAPABILITIES } from '../services/notificationService'
import { NOTIFICATION_KIND_LABELS, type AppNotification, type NotificationKind } from '../types'

const KIND_META: Record<NotificationKind, { icon: ReactNode; color: string }> = {
  DEBT_UPCOMING: { icon: <ClockCircleOutlined />, color: 'processing' },
  DEBT_DUE: { icon: <ClockCircleOutlined />, color: 'warning' },
  DEBT_OVERDUE: { icon: <ExclamationCircleOutlined />, color: 'error' },
  LOW_STOCK: { icon: <InboxOutlined />, color: 'warning' },
  PAYMENT_QR: { icon: <QrcodeOutlined />, color: 'success' },
}

function safeInternalLink(link: string | null): string | null {
  return link !== null && link.startsWith('/') && !link.startsWith('//') ? link : null
}

/** Trung tâm thông báo chuẩn Ant Design Pro. */
export function NotificationsPage() {
  const navigate = useNavigate()
  const { token } = antdTheme.useToken()
  const { status, error, items, unreadCount, actionError, reload, markRead, markAllRead } = useNotifications()
  const readState = NOTIFICATION_CAPABILITIES.readState
  const [onlyUnread, setOnlyUnread] = useState(false)
  const [kind, setKind] = useState<NotificationKind | 'ALL'>('ALL')

  const visible = items.filter(
    (item: AppNotification) => (!onlyUnread || item.readAt === null) && (kind === 'ALL' || item.kind === kind),
  )

  return (
    <Space orientation="vertical" size={16} style={{ width: '100%' }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <div>
          <Typography.Title level={3} style={{ margin: 0 }}>Trung tâm thông báo</Typography.Title>
          <Typography.Text type="secondary">Cảnh báo công nợ đến hạn, tồn kho thấp và giao dịch thanh toán VietQR.</Typography.Text>
        </div>
        <Space>
          <Button icon={<ReloadOutlined spin={status === 'loading'} />} onClick={reload} disabled={status === 'loading'}>
            Tải lại
          </Button>
          {readState ? (
            <Button type="primary" icon={<CheckOutlined />} onClick={() => void markAllRead()} disabled={unreadCount === 0}>
              Đánh dấu đã đọc tất cả
            </Button>
          ) : null}
        </Space>
      </div>

      {actionError ? (
        <Alert type="error" showIcon title={getErrorMessage(actionError, 'Không cập nhật được trạng thái thông báo.')} />
      ) : null}

      <Card>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 12, marginBottom: 16 }}>
          {readState ? (
            <Segmented
              value={onlyUnread ? 'unread' : 'all'}
              onChange={(v) => setOnlyUnread(v === 'unread')}
              options={[
                { label: `Tất cả (${items.length})`, value: 'all' },
                { label: `Chưa đọc (${unreadCount})`, value: 'unread' },
              ]}
            />
          ) : null}
          <Select
            style={{ width: 220 }}
            value={kind}
            onChange={(v) => setKind(v as NotificationKind | 'ALL')}
            options={[
              { value: 'ALL', label: 'Tất cả loại thông báo' },
              ...(Object.entries(NOTIFICATION_KIND_LABELS) as [NotificationKind, string][]).map(([k, label]) => ({
                value: k,
                label,
              })),
            ]}
          />
        </div>

        {status === 'loading' && items.length === 0 ? (
          <div style={{ textAlign: 'center', padding: 40 }}><Spin /></div>
        ) : status === 'error' ? (
          <Alert
            type="error"
            showIcon
            title="Không tải được danh sách thông báo"
            description={getErrorMessage(error)}
            action={<Button size="small" onClick={reload}>Thử lại</Button>}
          />
        ) : visible.length === 0 ? (
          <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Không có thông báo nào phù hợp" />
        ) : (
          <Space orientation="vertical" size={8} style={{ width: '100%' }}>
            {visible.map((item) => {
              const meta = KIND_META[item.kind] ?? KIND_META.DEBT_DUE
              const unread = readState && item.readAt === null
              const href = safeInternalLink(item.link)
              return (
                <div
                  key={item.id}
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 12,
                    padding: '12px 14px',
                    borderRadius: 8,
                    border: `1px solid ${token.colorBorderSecondary}`,
                    background: unread ? token.colorPrimaryBg : 'transparent',
                  }}
                >
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <Space size={8} wrap style={{ marginBottom: 4 }}>
                      <Tag color={meta.color} icon={meta.icon} style={{ marginInlineEnd: 0 }}>
                        {NOTIFICATION_KIND_LABELS[item.kind] ?? item.title}
                      </Tag>
                      {unread ? <Tag color="blue" style={{ marginInlineEnd: 0 }}>Mới</Tag> : null}
                      <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                        {formatDateTime(item.createdAt)}
                      </Typography.Text>
                    </Space>
                    <Typography.Paragraph style={{ marginBottom: 0, fontSize: 13 }}>{item.message}</Typography.Paragraph>
                  </div>
                  <Space>
                    {unread ? (
                      <Button size="small" onClick={() => void markRead(item.id)}>Đã đọc</Button>
                    ) : null}
                    {href ? (
                      <Button
                        size="small"
                        type="primary"
                        ghost
                        onClick={async () => {
                          if (unread) await markRead(item.id)
                          navigate(href)
                        }}
                      >
                        Mở ngay
                      </Button>
                    ) : null}
                  </Space>
                </div>
              )
            })}
          </Space>
        )}
      </Card>
    </Space>
  )
}
