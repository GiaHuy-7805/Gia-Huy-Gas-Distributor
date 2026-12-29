import { useContext, useMemo, type ReactNode } from 'react'
import { NotificationContext, type NotificationContextValue } from './notificationContext'
import { ToastContext } from './toastContext'

const NOTIFY_DURATION = 4500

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