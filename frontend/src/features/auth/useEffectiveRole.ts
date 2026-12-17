import { useSyncExternalStore } from 'react'
import { env } from '../../shared/config/env'
import { getPrimaryRole } from './permissions'
import type { Role } from './types'
import { useAuth } from './useAuth'

/**
 * Vai trò xem thử cho giai đoạn CHƯA có đăng nhập thật (B1). Chỉ hoạt động khi `VITE_USE_MOCK=true`
 * và chưa có phiên đăng nhập; khi có phiên thật, vai trò lấy từ người dùng và công cụ này tự vô hiệu.
 * Không phải cơ chế bảo mật: backend vẫn là nơi kiểm tra quyền.
 */
export const PREVIEW_ROLES: readonly Role[] = ['STAFF', 'MANAGER', 'ADMIN', 'SHIPPER']

let previewRole: Role = 'STAFF'
const listeners = new Set<() => void>()

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

function setPreviewRole(role: Role) {
  previewRole = role
  listeners.forEach((listener) => listener())
}

export interface EffectiveRole {
  /** Vai trò đang dùng để quyết định giao diện; `null` nếu chưa đăng nhập và không ở chế độ xem thử. */
  role: Role | null
  /** `true` khi vai trò đến từ bộ chọn xem thử chứ không phải đăng nhập thật. */
  isPreview: boolean
  previewRole: Role
  setPreviewRole: (role: Role) => void
}

export function useEffectiveRole(): EffectiveRole {
  const { user } = useAuth()
  const selected = useSyncExternalStore(subscribe, () => previewRole)
  const realRole = getPrimaryRole(user)
  const isPreview = realRole === null && env.useMock
  return { role: realRole ?? (isPreview ? selected : null), isPreview, previewRole: selected, setPreviewRole }
}
