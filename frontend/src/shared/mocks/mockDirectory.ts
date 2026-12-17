import type { StaffRef } from '../types/directory'

/**
 * DỮ LIỆU DEMO. Tên người dùng dưới đây do mock đặt ra, không phải số liệu thật của Gas Gia Huy.
 * Khách hàng, sản phẩm và đơn hàng mock nằm chung một nơi: `features/orders/mocks/orderStore.ts`.
 *
 * Hệ thống chỉ còn Chủ cửa hàng (admin) và Quản lý (manager) đăng nhập. Nhân viên giao hàng chỉ là tên trong
 * danh sách để gán vào đơn, không có tài khoản. `staff1`/`staff2`/`formerStaff` là vai trò cũ, giữ tạm cho
 * bản xem trước đăng nhập và lịch sử cũ cho tới bước bỏ hai vai trò.
 */
export const MOCK_STAFF = {
  admin: { id: 'u-admin', fullName: 'Nguyễn Gia Huy' },
  manager: { id: 'u-manager', fullName: 'Trần Thị Mai' },
  staff1: { id: 'u-staff1', fullName: 'Lê Thị Lan' },
  staff2: { id: 'u-staff2', fullName: 'Phạm Quốc Bảo' },
  /** Đã nghỉ việc: vẫn hiện trong lịch sử, không còn trong danh sách chọn (BR-26). */
  formerStaff: { id: 'u-staff0', fullName: 'Hoàng Văn Nam', employmentEnded: true },
  /** Người giao dùng chung một danh sách với màn Tạo đơn (cùng mã `u-ship-*`). */
  shipper1: { id: 'u-ship-tai', fullName: 'Phạm Văn Tài' },
  shipper2: { id: 'u-ship-khoa', fullName: 'Võ Minh Khoa' },
  shipper3: { id: 'u-ship-loc', fullName: 'Đặng Hữu Lộc', employmentEnded: true },
} as const satisfies Record<string, StaffRef>
export type MockStaffKey = keyof typeof MOCK_STAFF

/** Người lập đơn: chỉ chủ cửa hàng và quản lý. */
export const MOCK_SELLER_KEYS: readonly MockStaffKey[] = ['admin', 'manager']
/** Người giao trong danh sách chọn: chỉ người đang làm. */
export const MOCK_SHIPPER_KEYS: readonly MockStaffKey[] = ['shipper1', 'shipper2']

export function findMockStaffById(id: string): StaffRef | null {
  return Object.values<StaffRef>(MOCK_STAFF).find((staff) => staff.id === id) ?? null
}
