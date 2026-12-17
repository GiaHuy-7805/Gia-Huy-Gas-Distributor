import { useContext } from 'react'
import { NotificationContext, type NotificationContextValue } from './notificationContext'

export function useNotify(): NotificationContextValue['notify'] {
  const context = useContext(NotificationContext)
  if (!context) throw new Error('useNotify phải được dùng bên trong <NotificationProvider>.')
  return context.notify
}
