import { CheckCircle2, Info, TriangleAlert } from 'lucide-react'
import { useCallback, useState, type ReactNode } from 'react'
import { cn, Toast, ToastDescription, ToastProvider, ToastTitle, ToastViewport } from '../ui'
import { ToastContext, type ToastMessage, type ToastVariant } from './toastContext'

interface ToastItem extends ToastMessage {
  id: number
  variant: ToastVariant
}

const VARIANT_STYLE: Record<ToastVariant, { icon: typeof Info; className: string; duration: number }> = {
  success: { icon: CheckCircle2, className: 'text-success', duration: 4000 },
  error: { icon: TriangleAlert, className: 'text-destructive', duration: 7000 },
  info: { icon: Info, className: 'text-info', duration: 4000 },
}

let nextToastId = 1

/**
 * Toast tạm thời DUY NHẤT của ứng dụng (Radix Toast, một viewport). Đặt một lần trong AppProviders.
 * `useToast`, `useNotify` và `useToastHost` đều đi qua đây; thông báo nghiệp vụ lưu trữ nằm ở features/notifications.
 */
export function ToastHost({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([])

  const notify = useCallback((message: ToastMessage) => {
    setItems((current) => [...current.slice(-3), { ...message, id: nextToastId++, variant: message.variant ?? 'info' }])
  }, [])

  const dismiss = useCallback((id: number) => setItems((current) => current.filter((item) => item.id !== id)), [])

  return (
    <ToastContext.Provider value={notify}>
      <ToastProvider swipeDirection="right">
        {children}
        {items.map((item) => {
          const style = VARIANT_STYLE[item.variant]
          const Icon = style.icon
          return (
            <Toast
              key={item.id}
              duration={item.duration ?? style.duration}
              onOpenChange={(open) => {
                if (!open) dismiss(item.id)
              }}
            >
              <div className="flex items-start gap-3">
                <Icon className={cn('mt-0.5 h-4 w-4 shrink-0', style.className)} aria-hidden="true" />
                <div className="min-w-0">
                  <ToastTitle className="text-sm font-semibold">{item.title}</ToastTitle>
                  {item.description ? (
                    <ToastDescription className="mt-1 break-words text-xs text-muted-foreground">{item.description}</ToastDescription>
                  ) : null}
                </div>
              </div>
            </Toast>
          )
        })}
        <ToastViewport />
      </ToastProvider>
    </ToastContext.Provider>
  )
}