import * as DialogPrimitive from '@radix-ui/react-dialog'
import type { ReactNode } from 'react'
import { cn } from '../ui'

interface DrawerProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Tiêu đề cho trình đọc màn hình (không hiện ra). */
  title: string
  className?: string
  children: ReactNode
}

/** Ngăn kéo từ mép trái (menu trên điện thoại). Dựa trên Radix Dialog: có khóa focus, Escape và bấm nền để đóng. */
export function Drawer({ open, onOpenChange, title, className, children }: DrawerProps) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-modal bg-foreground/35 md:hidden" />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          className={cn(
            'fixed inset-y-0 left-0 z-modal flex w-72 max-w-[85vw] flex-col border-r bg-card text-card-foreground shadow-lg focus:outline-none md:hidden',
            className,
          )}
        >
          <DialogPrimitive.Title className="sr-only">{title}</DialogPrimitive.Title>
          {children}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}
