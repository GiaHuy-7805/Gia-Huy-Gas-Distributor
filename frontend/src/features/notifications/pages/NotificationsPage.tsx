import { AlarmClock, BellOff, CheckCheck, FlaskConical, PackageMinus, RefreshCw, TimerOff, TriangleAlert, type LucideIcon } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { getErrorMessage } from '../../../shared/api/errors'
import { env } from '../../../shared/config/env'
import {
  Badge, Button, Card, Select, SelectContent, SelectItem, SelectTrigger, SelectValue, cn,
} from '../../../shared/ui'
import { formatDateTime } from '../../../shared/utils/format'
import { useNotifications } from '../NotificationsProvider'
import { NOTIFICATION_CAPABILITIES } from '../services/notificationService'
import { NOTIFICATION_KIND_LABELS, type AppNotification, type NotificationKind } from '../types'

const KIND_ICONS: Record<NotificationKind, LucideIcon> = {
  DEBT_DUE: AlarmClock,
  DEBT_OVERDUE: TimerOff,
  LOW_STOCK: PackageMinus,
}

const KIND_TONE: Record<NotificationKind, string> = {
  DEBT_DUE: 'bg-warning-soft text-warning',
  DEBT_OVERDUE: 'bg-destructive/10 text-destructive',
  LOW_STOCK: 'bg-info-soft text-info',
}

/** Chỉ cho phép liên kết nội bộ một dấu `/`, tránh chuyển người dùng ra ngoài hoặc tới giao thức lạ. */
function safeInternalLink(link: string | null): string | null {
  return link !== null && link.startsWith('/') && !link.startsWith('//') ? link : null
}

/** UC-18, UC-20 · Trung tâm thông báo: nợ đến hạn/quá hạn (BR-14) và tồn kho thấp (BR-22). */
export function NotificationsPage() {
  const { status, error, items, unreadCount, actionError, reload, markRead, markAllRead } = useNotifications()
  const readState = NOTIFICATION_CAPABILITIES.readState
  const [onlyUnread, setOnlyUnread] = useState(false)
  const [kind, setKind] = useState<NotificationKind | 'ALL'>('ALL')

  const visible = items.filter(
    (item: AppNotification) => (!onlyUnread || item.readAt === null) && (kind === 'ALL' || item.kind === kind),
  )

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight">Trung tâm thông báo</h1>
          <p className="text-sm text-muted-foreground">Nợ đến hạn, nợ quá hạn và mặt hàng dưới mức tồn tối thiểu.</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={reload} disabled={status === 'loading'}>
            <RefreshCw className={cn('h-4 w-4', status === 'loading' && 'animate-spin')} aria-hidden="true" /> Tải lại
          </Button>
          {readState ? (
            <Button size="sm" onClick={() => void markAllRead()} disabled={unreadCount === 0}>
              <CheckCheck className="h-4 w-4" aria-hidden="true" /> Đánh dấu đã đọc tất cả
            </Button>
          ) : null}
        </div>
      </header>

      {env.useMock ? (
        <div role="note" className="flex items-start gap-3 rounded-lg border bg-warning-soft p-3 text-sm text-warning">
          <FlaskConical className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <p><strong>Thông báo demo (mock)</strong> — backend chưa có API thông báo. Trạng thái đã đọc chỉ nằm trong bộ nhớ và mất khi tải lại trang.</p>
        </div>
      ) : null}

      {actionError ? (
        <div role="alert" className="flex items-center gap-2 rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
          <TriangleAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
          {getErrorMessage(actionError, 'Không cập nhật được trạng thái thông báo.')}
        </div>
      ) : null}

      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center gap-2 border-b p-4">
          {readState ? (
            <div role="group" aria-label="Lọc theo trạng thái đọc" className="flex gap-2">
              {[{ value: false, label: 'Tất cả' }, { value: true, label: `Chưa đọc (${unreadCount})` }].map((tab) => (
                <button
                  key={String(tab.value)}
                  type="button"
                  aria-pressed={onlyUnread === tab.value}
                  onClick={() => setOnlyUnread(tab.value)}
                  className={cn(
                    'rounded-full border px-3 py-1.5 text-sm font-semibold transition-colors duration-fast focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                    onlyUnread === tab.value ? 'border-primary bg-primary text-primary-foreground' : 'bg-card hover:bg-muted',
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          ) : null}
          <Select value={kind} onValueChange={(value) => setKind(value as NotificationKind | 'ALL')}>
            <SelectTrigger aria-label="Lọc theo loại thông báo" className="w-48">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">Mọi loại</SelectItem>
              {(Object.keys(NOTIFICATION_KIND_LABELS) as NotificationKind[]).map((value) => (
                <SelectItem key={value} value={value}>{NOTIFICATION_KIND_LABELS[value]}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {status === 'loading' || status === 'idle' ? (
          <div role="status" aria-live="polite" className="space-y-3 p-4">
            <span className="sr-only">Đang tải thông báo…</span>
            {Array.from({ length: 4 }, (_, index) => <div key={index} className="h-16 animate-pulse rounded-md bg-muted" />)}
          </div>
        ) : null}

        {status === 'error' ? (
          <div role="alert" className="flex flex-col items-center gap-3 p-10 text-center">
            <TriangleAlert className="h-8 w-8 text-destructive" aria-hidden="true" />
            <h2 className="text-lg font-semibold">Không tải được thông báo</h2>
            <p className="max-w-md text-sm text-muted-foreground">{getErrorMessage(error)}</p>
            <Button variant="outline" onClick={reload}><RefreshCw className="h-4 w-4" aria-hidden="true" /> Thử lại</Button>
          </div>
        ) : null}

        {status === 'ready' && visible.length === 0 ? (
          <div className="flex flex-col items-center gap-3 p-10 text-center">
            <BellOff className="h-8 w-8 text-muted-foreground" aria-hidden="true" />
            <h2 className="text-lg font-semibold">{items.length === 0 ? 'Chưa có thông báo' : 'Không có thông báo phù hợp'}</h2>
            <p className="max-w-md text-sm text-muted-foreground">
              {items.length === 0 ? 'Khi có nợ đến hạn hoặc hàng sắp hết, thông báo sẽ hiện ở đây.' : 'Thử bỏ bộ lọc để xem tất cả thông báo.'}
            </p>
          </div>
        ) : null}

        {status === 'ready' && visible.length > 0 ? (
          <ul className="divide-y">
            {visible.map((item) => {
              const Icon = KIND_ICONS[item.kind]
              const unread = readState && item.readAt === null
              const link = safeInternalLink(item.link)
              return (
                <li key={item.id} className={cn('flex gap-3 p-4', unread && 'bg-primary/5')}>
                  <span className={cn('mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full', KIND_TONE[item.kind])}>
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-sm font-semibold">{item.title}</h2>
                      <Badge variant="outline">{NOTIFICATION_KIND_LABELS[item.kind]}</Badge>
                      {unread ? <Badge>Mới</Badge> : null}
                    </div>
                    <p className="text-sm text-muted-foreground">{item.message}</p>
                    <p className="text-xs text-muted-foreground">{formatDateTime(item.createdAt)}</p>
                    <div className="flex flex-wrap gap-2 pt-1">
                      {link ? (
                        <Button asChild variant="outline" size="sm">
                          <Link to={link} onClick={() => { if (unread) void markRead(item.id) }}>Xem chi tiết</Link>
                        </Button>
                      ) : null}
                      {unread ? (
                        <Button variant="ghost" size="sm" onClick={() => void markRead(item.id)}>Đánh dấu đã đọc</Button>
                      ) : null}
                    </div>
                  </div>
                </li>
              )
            })}
          </ul>
        ) : null}
      </Card>
    </div>
  )
}
