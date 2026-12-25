import { apiRequest } from '../../../shared/api/httpClient'
import { selectAdapter } from '../../../shared/api/serviceAdapter'
import type { PageResult } from '../../../shared/api/types'
import type { Role } from '../../auth/types'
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

interface BackendUserRow {
  id: string
  username: string
  fullName: string
  phone: string | null
  email: string | null
  roles: Role[]
  accountStatus: 'ACTIVE' | 'LOCKED'
  mustChangePassword: boolean
  lastLoginAt: string | null
  version: number
}

const mapUser = (row: BackendUserRow): StaffUser => ({
  id: row.id,
  username: row.username,
  fullName: row.fullName,
  phone: row.phone,
  email: row.email,
  roles: row.roles,
  accountStatus: row.accountStatus,
  employmentStatus: row.accountStatus === 'ACTIVE' ? 'DANG_LAM' : 'DA_NGHI',
  hiredDate: null,
  leftDate: null,
  mustChangePassword: row.mustChangePassword,
  lastLoginAt: row.lastLoginAt,
  version: row.version,
})

const liveStaffAdapter: StaffService = {
  async list(query, signal) {
    const page = await apiRequest<PageResult<BackendUserRow>>('/api/v1/users', {
      query: {
        search: query.search || undefined,
        role: query.role === 'ALL' ? undefined : query.role,
        status: query.account === 'ALL' ? undefined : query.account,
        page: query.page,
        pageSize: query.pageSize,
      },
      signal,
    })
    const items = page.items.map(mapUser)
    return {
      items,
      total: page.total,
      counts: {
        ALL: page.total,
        DANG_LAM: items.filter((u) => u.employmentStatus === 'DANG_LAM').length,
        DA_NGHI: items.filter((u) => u.employmentStatus === 'DA_NGHI').length,
      },
    }
  },
  create: async (req) => mapUser(await apiRequest<BackendUserRow>('/api/v1/users', {
    method: 'POST',
    body: { username: req.username, password: req.initialPassword, fullName: req.fullName, phone: req.phone, email: req.email, roles: req.roles },
  })),
  updateProfile: async (id, req) => mapUser(await apiRequest<BackendUserRow>(`/api/v1/users/${id}`, { method: 'PUT', body: req })),
  changeRoles: async (id, req) => mapUser(await apiRequest<BackendUserRow>(`/api/v1/users/${id}/roles`, { method: 'PATCH', body: req })),
  lockAccount: async (id, req) => mapUser(await apiRequest<BackendUserRow>(`/api/v1/users/${id}/lock`, { method: 'POST', body: req })),
  unlockAccount: async (id, req) => mapUser(await apiRequest<BackendUserRow>(`/api/v1/users/${id}/unlock`, { method: 'POST', body: req })),
  markLeft: async (id, req) => mapUser(await apiRequest<BackendUserRow>(`/api/v1/users/${id}/lock`, { method: 'POST', body: { reason: req.reason, version: req.version } })),
  reinstate: async (id, req) => mapUser(await apiRequest<BackendUserRow>(`/api/v1/users/${id}/unlock`, { method: 'POST', body: { reason: req.reason, version: req.version } })),
}

export const staffService: StaffService = selectAdapter<StaffService>({
  mock: staffMockAdapter,
  live: liveStaffAdapter,
})
