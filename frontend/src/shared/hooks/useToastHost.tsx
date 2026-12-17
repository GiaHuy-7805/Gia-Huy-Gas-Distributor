import { useCallback, type ReactNode } from 'react'
import { useToast } from './useToast'

/**
 * API cũ `notify(tone, title, description)` + `toastHost`. Toast nay do `ToastHost` toàn cục hiển thị
 * (một viewport duy nhất) nên `toastHost` luôn là `null`; trang vẫn có thể giữ dòng `{toastHost}`.
 * Phải dùng bên trong `<ToastHost>` (app/providers.tsx).
 */
export function useToastHost(): {
  notify: (tone: 'success' | 'error', title: string, description?: string) => void
  toastHost: ReactNode
} {
  const toast = useToast()

  const notify = useCallback(
    (tone: 'success' | 'error', title: string, description?: string) =>
      toast({ title, description, variant: tone, duration: tone === 'error' ? 6000 : 3500 }),
    [toast],
  )

  return { notify, toastHost: null }
}