import { createContext } from 'react'

export type ToastVariant = 'success' | 'error' | 'info'

export interface ToastMessage {
  title: string
  description?: string
  variant?: ToastVariant
  /** Thời gian hiển thị (ms). Không khai báo thì theo biến thể (thành công/thông tin 4 giây, lỗi 7 giây). */
  duration?: number
}

export const ToastContext = createContext<((message: ToastMessage) => void) | null>(null)