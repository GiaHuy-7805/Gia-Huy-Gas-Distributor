import { useMemo } from 'react'
import { buildPreviewUser } from './previewSession'
import type { AuthUser } from './types'
import { useAuth } from './useAuth'

/**
 * Người dùng dùng để quyết định ẩn/hiện chức năng trên giao diện: tài khoản thật nếu đã đăng nhập,
 * nếu không thì vai trò xem trước (chỉ tồn tại khi route guard tắt). Backend vẫn là nơi kiểm tra quyền thật.
 */
export function useActor(): AuthUser | null {
  const { user, previewRole } = useAuth()
  return useMemo(() => user ?? (previewRole ? buildPreviewUser(previewRole) : null), [user, previewRole])
}
