import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { hasPermission } from '../auth/permissions'
import { useAuth } from '../auth/useAuth'
import { setNotificationMockUser } from './mocks/notificationMock'
import { notificationService } from './services/notificationService'
import { NOTIFICATION_PERMISSION, type AppNotification } from './types'

type LoadStatus = 'idle' | 'loading' | 'ready' | 'error'

interface NotificationsContextValue {
  /** `false` khi người dùng không có quyền xem thông báo (không có NOTIFICATION_READ): không tải và không hiện chuông. */
  enabled: boolean
  status: LoadStatus
  error: unknown
  items: readonly AppNotification[]
  unreadCount: number
  /** Lỗi của lần đánh dấu đã đọc gần nhất (nếu có). */
  actionError: unknown
  reload: () => void
  markRead: (id: string) => Promise<void>
  markAllRead: () => Promise<void>
}

const NotificationsContext = createContext<NotificationsContextValue | null>(null)

/** Giữ danh sách thông báo dùng chung cho chuông ở header và trang Trung tâm thông báo. */
export function NotificationsProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  const enabled = hasPermission(user, NOTIFICATION_PERMISSION)
  const userId = user?.id ?? null
  const [status, setStatus] = useState<LoadStatus>('idle')
  const [error, setError] = useState<unknown>(null)
  const [items, setItems] = useState<readonly AppNotification[]>([])
  const [actionError, setActionError] = useState<unknown>(null)
  const [reloadToken, setReloadToken] = useState(0)

  useEffect(() => {
    setNotificationMockUser(userId)
    if (!enabled) {
      setItems([])
      setStatus('idle')
      return
    }
    const controller = new AbortController()
    setStatus('loading')
    setError(null)
    notificationService
      .list(controller.signal)
      .then((list) => {
        setItems(list)
        setStatus('ready')
      })
      .catch((failure: unknown) => {
        if (failure instanceof DOMException && failure.name === 'AbortError') return
        setError(failure)
        setStatus('error')
      })
    return () => controller.abort()
  }, [enabled, userId, reloadToken])

  const reload = useCallback(() => setReloadToken((token) => token + 1), [])

  const markRead = useCallback(async (id: string) => {
    setActionError(null)
    try {
      const updated = await notificationService.markRead(id)
      setItems((current) => current.map((item) => (item.id === id ? updated : item)))
    } catch (failure) {
      setActionError(failure)
    }
  }, [])

  const markAllRead = useCallback(async () => {
    setActionError(null)
    try {
      await notificationService.markAllRead()
      const now = new Date().toISOString()
      setItems((current) => current.map((item) => (item.readAt === null ? { ...item, readAt: now } : item)))
    } catch (failure) {
      setActionError(failure)
    }
  }, [])

  const value = useMemo<NotificationsContextValue>(
    () => ({
      enabled,
      status,
      error,
      items,
      unreadCount: items.filter((item) => item.readAt === null).length,
      actionError,
      reload,
      markRead,
      markAllRead,
    }),
    [enabled, status, error, items, actionError, reload, markRead, markAllRead],
  )

  return <NotificationsContext.Provider value={value}>{children}</NotificationsContext.Provider>
}

export function useNotifications(): NotificationsContextValue {
  const context = useContext(NotificationsContext)
  if (!context) throw new Error('useNotifications phải được dùng bên trong <NotificationsProvider>.')
  return context
}

export function useOptionalNotifications(): NotificationsContextValue | null {
  return useContext(NotificationsContext)
}
