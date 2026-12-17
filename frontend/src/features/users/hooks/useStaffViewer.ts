import { useEffect, useState } from 'react'
import { env } from '../../../shared/config/env'
import { hasPermission } from '../../auth/permissions'
import { useAuth } from '../../auth/useAuth'
import { setMockActor } from '../mocks/staffMock'
import { DEFAULT_PREVIEW_VIEWER_ID, PREVIEW_VIEWERS, type PreviewViewer } from '../mocks/previewViewers'
import { USER_PERMISSIONS } from '../types'

export interface StaffViewer {
  /** Id người đang thao tác; `null` khi chưa có phiên. */
  id: string | null
  canRead: boolean
  canWrite: boolean
  /** `true` khi đang xem thử bằng vai trò giả lập (chưa có đăng nhập thật, chỉ với mock). */
  isPreview: boolean
  previewOptions: readonly PreviewViewer[]
  previewId: string
  setPreviewId: (id: string) => void
}

/**
 * Xác định ai đang xem trang và quyền của họ:
 * 1. Có phiên đăng nhập thật → dùng quyền backend trả về (USER_READ / USER_WRITE).
 * 2. Chưa có phiên + `VITE_USE_MOCK=true` → chế độ xem thử, chọn ADMIN hoặc MANAGER.
 * 3. Còn lại → không có quyền nào.
 * Đây chỉ là tiện ích giao diện; backend mới kiểm tra quyền thật.
 */
export function useStaffViewer(): StaffViewer {
  const { user } = useAuth()
  const [previewId, setPreviewId] = useState(DEFAULT_PREVIEW_VIEWER_ID)

  const preview = !user && env.useMock ? (PREVIEW_VIEWERS.find((viewer) => viewer.id === previewId) ?? null) : null
  const id = user?.id ?? preview?.id ?? null

  // Mock đóng vai backend nên cần biết "người gọi API" là ai. Khai báo trước khi trang tải dữ liệu.
  useEffect(() => {
    setMockActor(id)
    return () => setMockActor(null)
  }, [id])

  const permissions = user ? user.permissions : (preview?.permissions ?? [])
  const has = (code: string) => (user ? hasPermission(user, code) : permissions.includes(code))

  return {
    id,
    canRead: has(USER_PERMISSIONS.read),
    canWrite: has(USER_PERMISSIONS.write),
    isPreview: preview !== null,
    previewOptions: PREVIEW_VIEWERS,
    previewId,
    setPreviewId,
  }
}
