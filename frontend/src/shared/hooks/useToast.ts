import { useContext } from 'react'
import { ToastContext } from '../components/toastContext'

export function useToast() {
  const notify = useContext(ToastContext)
  if (!notify) throw new Error('useToast phải được dùng bên trong <ToastHost>.')
  return notify
}