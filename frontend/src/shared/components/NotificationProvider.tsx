import { useContext, useMemo, type ReactNode } from 'react'
import { NotificationContext, type NotificationContextValue } from './notificationContext'
import { ToastContext } from './toastContext'

/** `useNotify` ngày trước hiển thị 4,5 giây cho cả hai biến thể. */
const NOTIFY_DURATION = 4500

/**
 * Giữ API `useNotify({ title, description, variant: 'success' | 'error' })` cho các trang đã dùng.
 * Không còn Provider/Viewport Radix riêng: thông báo đi qua `ToastHost` (một viewport duy nhất),
 * nên phải đặt BÊN TRONG `<ToastHost>` (xem app/providers.tsx).
 */
export function NotificationProvider({ children }: { children: ReactNode }) {
  const toast = useContext(ToastContext)
  if (!toast) throw new Error('NotificationProvider phải được đặt bên trong <ToastHost>.')

  const value = useMemo<NotificationContextValue>(
    () => ({
      notify: ({ title, description, variant }) =>
        toast({ title, description, variant: variant === 'error' ? 'error' : 'success', duration: NOTIFY_DURATION }),
    }),
    [toast],
  )

  return <NotificationContext.Provider value={value}>{children}</NotificationContext.Provider>
}