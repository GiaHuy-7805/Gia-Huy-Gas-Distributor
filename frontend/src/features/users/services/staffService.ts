import { createUnavailableAdapter, selectAdapter } from '../../../shared/api/serviceAdapter'
import { staffMockAdapter } from '../mocks/staffMock'
import type {
  ChangeRolesRequest,
  CreateStaffRequest,
  LockAccountRequest,
  MarkLeftRequest,
  ReinstateRequest,
  StaffListQuery,
  StaffListResult,
  StaffUser,
  UnlockAccountRequest,
  UpdateStaffProfileRequest,
} from '../types'

/**
 * Ranh giới dữ liệu cho Người dùng/Nhân viên (UC-02, UC-26, BR-26).
 *
 * Backend HIỆN CHƯA CÓ endpoint quản lý người dùng (chỉ có /api/auth/*), nên:
 * - `VITE_USE_MOCK=true`: dữ liệu demo trong bộ nhớ, mô phỏng đúng các quy tắc BR-26.
 * - `VITE_USE_MOCK=false`: mọi lời gọi bị từ chối `NOT_IMPLEMENTED`, không trả dữ liệu giả.
 *
 * Người thực hiện luôn do backend suy ra từ access token, nên interface không nhận `actorId`.
 */
export interface StaffService {
  list(query: StaffListQuery, signal?: AbortSignal): Promise<StaffListResult>
  create(request: CreateStaffRequest): Promise<StaffUser>
  updateProfile(id: string, request: UpdateStaffProfileRequest): Promise<StaffUser>
  changeRoles(id: string, request: ChangeRolesRequest): Promise<StaffUser>
  lockAccount(id: string, request: LockAccountRequest): Promise<StaffUser>
  unlockAccount(id: string, request: UnlockAccountRequest): Promise<StaffUser>
  markLeft(id: string, request: MarkLeftRequest): Promise<StaffUser>
  reinstate(id: string, request: ReinstateRequest): Promise<StaffUser>
}

export const staffService: StaffService = selectAdapter<StaffService>({
  mock: staffMockAdapter,
  live: createUnavailableAdapter<StaffService>(
    'staffService',
    'Backend chưa có API quản lý người dùng/nhân viên; chỉ dùng được với VITE_USE_MOCK=true.',
  ),
})
