import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { cn } from '../ui'

interface PopoverProps {
  /** Tên truy cập của nút mở (aria-label). */
  label: string
  /** Nội dung nút mở. */
  trigger: ReactNode
  triggerClassName?: string
  /** Lớp riêng cho khung nội dung (đặt độ rộng, ví dụ `sm:w-80`). */
  panelClassName?: string
  align?: 'start' | 'end'
  children: ReactNode | ((api: { close: () => void }) => ReactNode)
}

/**
 * Khung bật/tắt (disclosure) dùng cho chuông thông báo và menu tài khoản: đóng khi bấm ra ngoài, nhấn Escape
 * (trả focus về nút) hoặc focus rời khỏi vùng. Không dùng role="menu" vì chưa hỗ trợ điều hướng mũi tên;
 * các mục là link/nút thường nằm trong thứ tự Tab. Trên màn hình hẹp khung nổi căn theo mép màn hình.
 */
export function Popover({ label, trigger, triggerClassName, panelClassName, align = 'end', children }: PopoverProps) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const panelId = useId()

  useEffect(() => {
    if (!open) return
    const isInside = (target: EventTarget | null) => target instanceof Node && !!rootRef.current?.contains(target)
    const onPointerDown = (event: PointerEvent) => {
      if (!isInside(event.target)) setOpen(false)
    }
    const onFocusIn = (event: FocusEvent) => {
      if (!isInside(event.target)) setOpen(false)
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      setOpen(false)
      triggerRef.current?.focus()
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('focusin', onFocusIn)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('focusin', onFocusIn)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  const close = () => setOpen(false)

  return (
    <div ref={rootRef} className="relative">
      <button
        ref={triggerRef}
        type="button"
        aria-label={label}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((previous) => !previous)}
        className={triggerClassName}
      >
        {trigger}
      </button>
      {open ? (
        <div
          id={panelId}
          className={cn(
            'fixed inset-x-2 top-[3.75rem] z-40 max-h-[calc(100vh-4.5rem)] overflow-y-auto rounded-lg border bg-card text-card-foreground shadow-lg',
            'sm:absolute sm:inset-x-auto sm:top-full sm:mt-2',
            align === 'end' ? 'sm:right-0' : 'sm:left-0',
            panelClassName,
          )}
        >
          {typeof children === 'function' ? children({ close }) : children}
        </div>
      ) : null}
    </div>
  )
}
