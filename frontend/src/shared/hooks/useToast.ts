import { useContext } from 'react'
import { ToastContext } from '../components/toastContext'

/** Toast tạm thời (ToastHost). Khác với thông báo nghiệp vụ lưu trữ ở features/notifications. `const notify = useToast(); notify({ title: 'Đã lưu', variant: 'success' })`. Lỗi hệ thống hiện toast, lỗi nhập liệu hiện dưới ô nhập. */
export function useToast() {
  const notify = useContext(ToastContext)
  if (!notify) throw new Error('useToast phải được dùng bên trong <ToastHost>.')
  return notify
}