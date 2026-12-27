import { AlertTriangle, Bell, CalendarClock, CheckCheck, Clock, PackageX, QrCode, RefreshCw } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { useOptionalNotifications } from '../../../features/notifications/NotificationsProvider'
import { NOTIFICATION_KIND_LABELS, type AppNotification, type NotificationKind } from '../../../features/notifications/types'
import { Popover } from '../../../shared/components/Popover'
import { ROUTE_PATHS } from '../../../shared/config/paths'
import { Button, cn } from '../../../shared/ui'
import { formatDateTime } from '../../../shared/utils/format'

const KIND_STYLE: Record<NotificationKind, { icon: typeof AlertTriangle; className: string }> = {
  DEBT_OVERDUE: { icon: AlertTriangle, className: 'bg-destructive/10 text-destructive' },
  DEBT_DUE: { icon: CalendarClock, className: 'bg-warning-soft text-warning' },
  DEBT_UPCOMING: { icon: Clock, className: 'bg-info-soft text-info' },
  LOW_STOCK: { icon: PackageX, className: 'bg-warning-soft text-warning' },
  PAYMENT_QR: { icon: QrCode, className: 'bg-success-soft text-success' },
}

export function NotificationPopover() {
  const navigate = useNavigate()
  const ctx = useOptionalNotifications()
  const status = ctx?.status ?? 'idle'
  const items = ctx?.items ?? []
  const unreadCount = ctx?.unreadCount ?? 0
  const reload = ctx?.reload ?? (() => undefined)
  const markRead = ctx?.markRead ?? (async () => undefined)
  const markAllRead = ctx?.markAllRead ?? (async () => undefined)
  const preview = items.slice(0, 8)

  const handleOpenItem = async (item: AppNotification, close: () => void) => {
    if (item.readAt === null) {
      await markRead(item.id)
    }
    close()
    if (item.link) navigate(item.link)
  }

  return (
    <Popover
      label={unreadCount > 0 ? `Thông báo (${unreadCount} chưa đọc)` : 'Thông báo'}
      triggerClassName="relative flex h-9 w-9 items-center justify-center rounded-xl text-foreground transition-colors duration-fast hover:bg-muted sm:h-10 sm:w-10"
      trigger={
        <>
          <Bell className="h-5 w-5" aria-hidden="true" />
          {unreadCount > 0 ? (
            <span
              aria-hidden="true"
              className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-bold leading-none text-destructive-foreground shadow-xs"
            >
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          ) : null}
        </>
      }
      panelClassName="sm:w-96"
    >
      {({ close }) => (
        <div className="flex max-h-[28rem] flex-col">
          <div className="flex items-center justify-between gap-2 border-b px-4 py-3">
            <div className="flex items-center gap-2">
              <p className="text-sm font-semibold">Thông báo</p>
              {unreadCount > 0 ? (
                <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-semibold text-primary tabular-nums">
                  {unreadCount} mới
                </span>
              ) : null}
            </div>
            <div className="flex items-center gap-1">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-7 w-7 text-muted-foreground"
                onClick={reload}
                aria-label="Làm mới thông báo"
                title="Làm mới"
              >
                <RefreshCw className={cn('h-3.5 w-3.5', status === 'loading' && 'animate-spin')} aria-hidden="true" />
              </Button>
              {unreadCount > 0 ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-7 px-2 text-xs text-primary"
                  onClick={() => void markAllRead()}
                >
                  <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  Đọc hết
                </Button>
              ) : null}
            </div>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto">
            {status === 'loading' && items.length === 0 ? (
              <div className="space-y-3 p-4" role="status" aria-label="Đang tải thông báo">
                {[0, 1, 2].map((row) => (
                  <div key={row} className="flex items-center gap-3">
                    <span className="h-8 w-8 shrink-0 animate-pulse rounded-lg bg-muted" />
                    <span className="flex-1 space-y-1.5">
                      <span className="block h-2.5 w-3/4 animate-pulse rounded bg-muted" />
                      <span className="block h-2.5 w-1/2 animate-pulse rounded bg-muted/70" />
                    </span>
                  </div>
                ))}
              </div>
            ) : status === 'error' ? (
              <div className="space-y-2 px-4 py-6 text-center text-xs text-muted-foreground">
                <p>Không tải được danh sách thông báo.</p>
                <Button type="button" variant="outline" size="sm" onClick={reload}>Thử lại</Button>
              </div>
            ) : preview.length === 0 ? (
              <p role="status" className="px-4 py-8 text-center text-xs text-muted-foreground">
                Hiện chưa có cảnh báo nợ đến hạn hay tồn kho thấp nào.
              </p>
            ) : (
              <ul className="divide-y divide-border/70">
                {preview.map((item) => {
                  const style = KIND_STYLE[item.kind] ?? KIND_STYLE.DEBT_DUE
                  const Icon = style.icon
                  const unread = item.readAt === null
                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => void handleOpenItem(item, close)}
                        className={cn(
                          'flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/60',
                          unread && 'bg-primary/[0.04]',
                        )}
                      >
                        <span className={cn('mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg', style.className)}>
                          <Icon className="h-4 w-4" aria-hidden="true" />
                        </span>
                        <span className="min-w-0 flex-1 space-y-0.5">
                          <span className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-foreground">{NOTIFICATION_KIND_LABELS[item.kind] ?? item.title}</span>
                            {unread ? <span className="h-2 w-2 shrink-0 rounded-full bg-primary" aria-label="Chưa đọc" /> : null}
                          </span>
                          <span className="line-clamp-2 block text-xs leading-relaxed text-muted-foreground">{item.message}</span>
                          <span className="block text-[11px] tabular-nums text-muted-foreground/80">{formatDateTime(item.createdAt)}</span>
                        </span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>

          <div className="border-t bg-muted/20 px-4 py-2.5 text-center">
            <Link
              to={ROUTE_PATHS.notifications}
              onClick={close}
              className="text-xs font-semibold text-primary hover:underline"
            >
              Xem tất cả thông báo ({items.length})
            </Link>
          </div>
        </div>
      )}
    </Popover>
  )
}
