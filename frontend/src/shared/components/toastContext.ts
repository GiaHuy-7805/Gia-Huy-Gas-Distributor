import { createContext } from 'react'

export type ToastVariant = 'success' | 'error' | 'info'

export interface ToastMessage {
  title: string
  description?: string
  variant?: ToastVariant
  duration?: number
}

export const ToastContext = createContext<((message: ToastMessage) => void) | null>(null)