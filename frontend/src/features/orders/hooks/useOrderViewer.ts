import { useMemo, useSyncExternalStore } from 'react'
import { env } from '../../../shared/config/env'
import { useAuth } from '../../auth/useAuth'
import type { AuthUser } from '../../auth/types'
import { DEFAULT_PREVIEW_VIEWER_KEY, PREVIEW_VIEWERS } from '../mocks/previewViewers'
import type { OrderViewer } from '../types'

const STORAGE_KEY = 'GiaHuyGas.orders.previewViewer'
const listeners = new Set<() => void>()

function readKey(): string {
  try {
    const stored = sessionStorage.getItem(STORAGE_KEY)
    if (stored && PREVIEW_VIEWERS.some((viewer) => viewer.key === stored)) return stored
  } catch {
    // sessionStorage có thể bị chặn; dùng mặc định.
  }
  return DEFAULT_PREVIEW_VIEWER_KEY
}

export function setPreviewViewerKey(key: string): void {
  try {
    sessionStorage.setItem(STORAGE_KEY, key)
  } catch {
    // Bỏ qua: chỉ mất khả năng nhớ lựa chọn sau khi tải lại.
  }
  listeners.forEach((listener) => listener())
}

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export interface OrderViewerState {
  /** Người dùng thật hoặc danh tính xem trước; `null` nếu chưa đăng nhập và không ở chế độ xem trước. */
  user: AuthUser | null
  viewer: OrderViewer | null
  /** `true` khi đang dùng danh tính xem trước của mock (không phải đăng nhập thật). */
  isPreview: boolean
  previewKey: string
}

/**
 * Nguồn danh tính cho module Đơn hàng. Có phiên đăng nhập thì dùng phiên thật. Chưa có (B1 chưa làm)
 * thì chỉ khi `VITE_USE_MOCK=true` và guard tắt mới cho chọn vai trò xem trước; ngoài ra là chưa đăng nhập.
 */
export function useOrderViewer(): OrderViewerState {
  const { user: authUser } = useAuth()
  const previewKey = useSyncExternalStore(subscribe, readKey, () => DEFAULT_PREVIEW_VIEWER_KEY)
  const previewAllowed = !authUser && env.useMock && !env.enforceRouteGuard

  return useMemo(() => {
    const user = authUser ?? (previewAllowed ? (PREVIEW_VIEWERS.find((item) => item.key === previewKey)?.user ?? null) : null)
    return {
      user,
      viewer: user ? { id: user.id, roles: user.roles } : null,
      isPreview: previewAllowed && user !== null,
      previewKey,
    }
  }, [authUser, previewAllowed, previewKey])
}
