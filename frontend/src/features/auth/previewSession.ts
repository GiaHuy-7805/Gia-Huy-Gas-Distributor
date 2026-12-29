import { ALL_PERMISSION_CODES, ROLE_PERMISSION_CODES } from './previewPermissions'
import type { AuthUser, Role } from './types'

export function buildPreviewUser(role: Role): AuthUser {
  return {
    id: `preview-${role.toLowerCase()}`,
    username: `xem-truoc-${role.toLowerCase()}`,
    fullName: 'Xem trước (không phải tài khoản thật)',
    roles: [role],
    permissions: role === 'ADMIN' ? ALL_PERMISSION_CODES : ROLE_PERMISSION_CODES[role],
    mustChangePassword: false,
  }
}
