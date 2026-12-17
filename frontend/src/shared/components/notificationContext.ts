import { createContext } from 'react'

export type NotificationVariant = 'success' | 'error'

export interface NotificationInput {
  title: string
  description?: string
  variant?: NotificationVariant
}

export interface NotificationContextValue {
  notify: (notification: NotificationInput) => void
}

export const NotificationContext = createContext<NotificationContextValue | null>(null)
