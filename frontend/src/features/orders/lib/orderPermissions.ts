import type { Role } from '../../auth/types'

/**
 * Quyền ở mức giao diện cho màn Tạo đơn. Chỉ để ẩn/hiện nút; backend kiểm tra lại mọi thao tác.
 * Seed quyền của backend không có mã riêng cho "duyệt vượt hạn mức", nên dựa theo vai trò theo BR-10:
 * chỉ ADMIN, MANAGER được duyệt.
 */
export function canApproveCreditOverride(role: Role | null): boolean {
  return role === 'ADMIN' || role === 'MANAGER'
}
