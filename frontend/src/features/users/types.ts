import type { Role } from '../auth/types'

export const USER_PERMISSIONS = {
  read: 'USER_READ',
  write: 'USER_WRITE',
} as const

export type AccountStatus = 'ACTIVE' | 'LOCKED'

export type EmploymentStatus = 'DANG_LAM' | 'DA_NGHI'

export interface StaffUser {
  id: string
  username: string
  fullName: string
  phone: string | null
  email: string | null
  roles: readonly Role[]
  accountStatus: AccountStatus
  employmentStatus: EmploymentStatus
  hiredDate: string | null
  leftDate: string | null
  mustChangePassword: boolean
  lastLoginAt: string | null
  version: number
}

export type EmploymentFilter = EmploymentStatus | 'ALL'
export type RoleFilter = Role | 'ALL'
export type AccountFilter = AccountStatus | 'ALL'

export interface StaffListQuery {
  search: string
  employment: EmploymentFilter
  role: RoleFilter
  account: AccountFilter
  page: number
  pageSize: number
}

export interface StaffListResult {
  items: StaffUser[]
  total: number
  counts: Record<EmploymentFilter, number>
}

export interface CreateStaffRequest {
  username: string
  fullName: string
  phone: string | null
  email: string | null
  hiredDate: string
  roles: readonly Role[]
  initialPassword: string
}

export interface UpdateStaffProfileRequest {
  fullName: string
  phone: string | null
  email: string | null
  hiredDate: string
  version: number
}

export interface ChangeRolesRequest {
  roles: readonly Role[]
  reason: string | null
  version: number
}

export interface LockAccountRequest {
  reason: string | null
  version: number
}

export interface UnlockAccountRequest {
  version: number
}

export interface MarkLeftRequest {
  leftDate: string
  reason: string | null
  version: number
}

export interface ReinstateRequest {
  unlockAccount: boolean
  reason: string | null
  version: number
}

export const REASON_REQUIRED = {
  lock: true,
  leave: true,
  roles: false,
  reinstate: false,
} as const

export const MAX_REASON_LENGTH = 500
