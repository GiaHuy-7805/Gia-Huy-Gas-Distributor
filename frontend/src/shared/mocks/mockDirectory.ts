import type { StaffRef } from '../types/directory'

export const MOCK_STAFF = {
  admin: { id: 'u-admin', fullName: 'Nguyễn Gia Huy' },
  manager: { id: 'u-manager', fullName: 'Trần Thị Mai' },
  staff1: { id: 'u-staff1', fullName: 'Lê Thị Lan' },
  staff2: { id: 'u-staff2', fullName: 'Phạm Quốc Bảo' },
  formerStaff: { id: 'u-staff0', fullName: 'Hoàng Văn Nam', employmentEnded: true },
  shipper1: { id: 'u-ship-tai', fullName: 'Phạm Văn Tài' },
  shipper2: { id: 'u-ship-khoa', fullName: 'Võ Minh Khoa' },
  shipper3: { id: 'u-ship-loc', fullName: 'Đặng Hữu Lộc', employmentEnded: true },
} as const satisfies Record<string, StaffRef>
export type MockStaffKey = keyof typeof MOCK_STAFF

export const MOCK_SELLER_KEYS: readonly MockStaffKey[] = ['admin', 'manager']
export const MOCK_SHIPPER_KEYS: readonly MockStaffKey[] = ['shipper1', 'shipper2']

export function findMockStaffById(id: string): StaffRef | null {
  return Object.values<StaffRef>(MOCK_STAFF).find((staff) => staff.id === id) ?? null
}
