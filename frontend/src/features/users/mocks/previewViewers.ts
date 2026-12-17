import type { Role } from '../../auth/types'

/**
 * CHỈ DÙNG ĐỂ XEM TRƯỚC khi chưa có đăng nhập thật (B1) và `VITE_USE_MOCK=true`.
 * Cho phép chọn "đang xem với tư cách" ADMIN hoặc MANAGER để kiểm tra giao diện theo quyền.
 * Quyền suy ra từ seed V2 của backend: ADMIN có USER_READ + USER_WRITE, MANAGER chỉ USER_READ.
 * Khi có AuthProvider thật, session thật luôn được ưu tiên và khối này không còn hiển thị.
 */
export interface PreviewViewer {
  id: string
  label: string
  role: Role
  permissions: readonly string[]
}

export const PREVIEW_VIEWERS: readonly PreviewViewer[] = [
  { id: 'demo-admin', label: 'Quản trị viên (ADMIN)', role: 'ADMIN', permissions: ['USER_READ', 'USER_WRITE'] },
  { id: 'demo-ltc', label: 'Lê Thị C (MANAGER)', role: 'MANAGER', permissions: ['USER_READ'] },
]

export const DEFAULT_PREVIEW_VIEWER_ID = 'demo-admin'
