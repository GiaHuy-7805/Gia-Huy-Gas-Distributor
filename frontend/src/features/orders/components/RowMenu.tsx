import { MoreVertical } from 'lucide-react'
import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { createPortal } from 'react-dom'
import { cn } from '../../../shared/ui'

export interface RowMenuItem {
  label: string
  onSelect: () => void
  destructive?: boolean
}

/** Menu 3 chấm của một dòng. Vẽ qua portal để không bị khung cuộn của bảng cắt mất. */
export function RowMenu({ items }: { items: readonly RowMenuItem[] }) {
  const [position, setPosition] = useState<{ top: number; right: number } | null>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const open = position !== null

  useEffect(() => {
    if (!open) return
    menuRef.current?.querySelector('button')?.focus()
    const close = () => setPosition(null)
    const outside = (event: PointerEvent) => {
      const target = event.target as Node
      if (!menuRef.current?.contains(target) && !triggerRef.current?.contains(target)) close()
    }
    document.addEventListener('pointerdown', outside)
    window.addEventListener('resize', close)
    window.addEventListener('scroll', close, true)
    return () => {
      document.removeEventListener('pointerdown', outside)
      window.removeEventListener('resize', close)
      window.removeEventListener('scroll', close, true)
    }
  }, [open])

  const toggle = () => {
    const rect = triggerRef.current!.getBoundingClientRect()
    // Gần đáy màn hình thì mở lên trên.
    const height = items.length * 36 + 8
    const top = rect.bottom + height > window.innerHeight ? Math.max(4, rect.top - height - 4) : rect.bottom + 4
    setPosition(open ? null : { top, right: Math.max(4, window.innerWidth - rect.right) })
  }

  const dismiss = () => {
    setPosition(null)
    triggerRef.current?.focus()
  }

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault()
      dismiss()
      return
    }
    if (event.key === 'Tab') return setPosition(null)
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
    event.preventDefault()
    const buttons = [...menuRef.current!.querySelectorAll('button')]
    const index = buttons.indexOf(document.activeElement as HTMLButtonElement)
    buttons[(index + (event.key === 'ArrowDown' ? 1 : -1) + buttons.length) % buttons.length]?.focus()
  }

  return (
    <>
      <button ref={triggerRef} type="button" className="inline-flex h-8 w-8 items-center justify-center rounded-md hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" aria-label="Thao tác" aria-haspopup="menu" aria-expanded={open} onClick={toggle}>
        <MoreVertical className="h-4 w-4" aria-hidden="true" />
      </button>
      {position
        ? createPortal(
            <div ref={menuRef} role="menu" onKeyDown={onKeyDown} style={position} className="fixed z-dropdown min-w-48 rounded-lg border bg-popover p-1 text-popover-foreground shadow-md">
              {items.map((item) => (
                <button
                  key={item.label}
                  type="button"
                  role="menuitem"
                  className={cn('flex h-9 w-full items-center rounded-md px-3 text-left text-sm hover:bg-muted focus-visible:bg-muted focus-visible:outline-none', item.destructive && 'text-destructive')}
                  onClick={() => {
                    dismiss()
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
    </>
  )
}
