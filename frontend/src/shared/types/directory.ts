import type { StatusCode } from '../ui'

export type CustomerGroup = Extract<StatusCode, 'LE' | 'QUAN' | 'VANG_LAI'>

export interface StaffRef {
  id: string
  fullName: string
  /** Nhân viên đã nghỉ vẫn hiện trong lịch sử (BR-26). */
  employmentEnded?: boolean
}

export interface CustomerRef {
  id: string
  name: string
  phone: string
  group: CustomerGroup
}
