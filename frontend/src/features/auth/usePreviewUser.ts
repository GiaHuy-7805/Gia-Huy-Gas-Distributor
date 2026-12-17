import { useState } from 'react'
import { env } from '../../shared/config/env'
import { createPreviewUser } from './demoPreview'
import type { AuthUser, Role } from './types'
import { useAuth } from './useAuth'

/**
 * Người dùng dùng để tính quyền giao diện: phiên thật nếu có; nếu chưa đăng nhập (B1 chưa làm),
 * đang chạy mock và route guard tắt thì cho chọn vai trò xem thử. Hết điều kiện này thì tự tắt.
 */
export function usePreviewUser(): {
  user: AuthUser | null
  canPreview: boolean
  previewRole: Role
  setPreviewRole: (role: Role) => void
} {
  const { user } = useAuth()
  const [previewRole, setPreviewRole] = useState<Role>('ADMIN')
  const canPreview = user === null && env.useMock && !env.enforceRouteGuard
  return { user: user ?? (canPreview ? createPreviewUser(previewRole) : null), canPreview, previewRole, setPreviewRole }
}
