import { MoreVertical } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react'
import { createPortal } from 'react-dom'
import { buttonVariants } from '../../../../shared/ui'

export interface RowMenuItem {
  id: string
  label: string
  onSelect: () => void
}

const GAP = 4

/**
 * Nút 3 chấm của một dòng bảng. Menu vẽ ra `document.body` để không bị khung cuộn ngang của bảng cắt mất.
 * Đóng bằng Esc, bấm ra ngoài, Tab hoặc khi cuộn; mũi tên lên/xuống, Home, End để di chuyển.
 */
export function RowMenu({ items }: { items: readonly RowMenuItem[] }) {
  const [open, setOpen] = useState(false)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    const menu = menuRef.current
    const trigger = triggerRef.current
    if (!open || !menu || !trigger) return
    const anchor = trigger.getBoundingClientRect()
    const below = anchor.bottom + GAP
    const fitsBelow = below + menu.offsetHeight <= window.innerHeight
    menu.style.top = `${fitsBelow ? below : Math.max(GAP, anchor.top - GAP - menu.offsetHeight)}px`
    menu.style.left = `${Math.max(GAP, anchor.right - menu.offsetWidth)}px`
    menu.querySelector<HTMLButtonElement>('[role="menuitem"]')?.focus({ preventScroll: true })
  }, [open])

  useEffect(() => {
    if (!open) return
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node
      if (!menuRef.current?.contains(target) && !triggerRef.current?.contains(target)) setOpen(false)
    }
    const close = () => setOpen(false)
    document.addEventListener('pointerdown', onPointerDown)
    window.addEventListener('scroll', close, true)
    window.addEventListener('resize', close)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('scroll', close, true)
      window.removeEventListener('resize', close)
    }
  }, [open])

  const closeAndRefocus = () => {
    setOpen(false)
    triggerRef.current?.focus()
  }

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault()
      closeAndRefocus()
      return
    }
    if (event.key === 'Tab') {
      closeAndRefocus()
      return
    }
    const buttons = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="menuitem"]'))
    const index = buttons.indexOf(document.activeElement as HTMLButtonElement)
    const next = { ArrowDown: index + 1, ArrowUp: index - 1, Home: 0, End: buttons.length - 1 }[event.key]
    if (next === undefined) return
    event.preventDefault()
    buttons[(next + buttons.length) % buttons.length]?.focus()
  }

  return (
    // Chặn sự kiện lan lên dòng bảng (kể cả từ portal) để bấm menu không mở luôn ngăn chi tiết.
    <div className="flex justify-end" onClick={(event) => event.stopPropagation()}>
      <button ref={triggerRef} type="button" className={buttonVariants({ variant: 'ghost', size: 'icon' })} aria-label="Thao tác" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((value) => !value)}>
        <MoreVertical className="h-4 w-4" aria-hidden="true" />
      </button>
      {open
        ? createPortal(
            <div ref={menuRef} role="menu" onKeyDown={onKeyDown} className="fixed z-40 min-w-48 rounded-lg border bg-card p-1 text-card-foreground shadow-lg">
              {items.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  role="menuitem"
                  tabIndex={-1}
                  className="block w-full rounded-md px-3 py-2 text-left text-sm hover:bg-muted focus:bg-muted focus:outline-none"
                  onClick={() => {
                    closeAndRefocus()
                    item.onSelect()
                  }}
                >
                  {item.label}
                </button>
              ))}
            </div>,
            document.body,
          )
        : null}
    </div>
  )
}
