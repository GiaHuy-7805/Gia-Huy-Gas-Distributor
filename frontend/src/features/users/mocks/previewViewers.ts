import type { Role } from '../../auth/types'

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
