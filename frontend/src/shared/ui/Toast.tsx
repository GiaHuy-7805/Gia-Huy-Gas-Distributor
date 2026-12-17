import * as ToastPrimitive from '@radix-ui/react-toast'
import { X } from 'lucide-react'
import type { ComponentPropsWithoutRef } from 'react'
import { cn } from './utils'

export const ToastProvider = ToastPrimitive.Provider
export const ToastRoot = ToastPrimitive.Root
export const ToastTitle = ToastPrimitive.Title
export const ToastDescription = ToastPrimitive.Description

export function ToastViewport({ className, ...props }: ComponentPropsWithoutRef<typeof ToastPrimitive.Viewport>) {
  return (
    <ToastPrimitive.Viewport
      className={cn('fixed bottom-0 right-0 z-toast flex w-full max-w-sm flex-col gap-2 p-4 outline-none', className)}
      {...props}
    />
  )
}

export function ToastClose({ className, ...props }: ComponentPropsWithoutRef<typeof ToastPrimitive.Close>) {
  return (
    <ToastPrimitive.Close
      className={cn('absolute right-3 top-3 rounded-md p-1 text-muted-foreground opacity-75 transition-opacity hover:bg-muted hover:text-foreground', className)}
      aria-label="Đóng thông báo"
      {...props}
    >
      <X className="h-4 w-4" />
    </ToastPrimitive.Close>
  )
}

export function Toast({ className, children, ...props }: ComponentPropsWithoutRef<typeof ToastPrimitive.Root>) {
  return (
    <ToastPrimitive.Root
      className={cn('relative rounded-lg border bg-card p-4 pr-10 text-card-foreground shadow-lg', className)}
      {...props}
    >
      {children}
      <ToastClose />
    </ToastPrimitive.Root>
  )
}
