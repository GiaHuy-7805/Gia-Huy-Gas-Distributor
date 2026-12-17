import { ALL_PERMISSION_CODES, ROLE_PERMISSION_CODES } from './previewPermissions'
import type { AuthUser, Role } from './types'

/**
 * CHỈ DÙNG KHI XEM TRƯỚC (`VITE_ENFORCE_ROUTE_GUARD=false`) vì chưa có đăng nhập thật (B1).
 * Đây KHÔNG phải phiên đăng nhập: không có token, không gọi API, không lưu trữ. Nó chỉ cho phép
 * xem giao diện theo từng vai trò. Khi bật route guard, hook `useActor` bỏ qua hoàn toàn mục này.
 */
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
