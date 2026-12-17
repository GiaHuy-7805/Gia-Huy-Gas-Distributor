import { ApiError } from '../../../shared/api/ApiError'
import type { FieldErrors } from '../../../shared/api/types'
import type { Role } from '../../auth/types'
import type { StaffService } from '../services/staffService'
import {
  MAX_REASON_LENGTH,
  REASON_REQUIRED,
  type ChangeRolesRequest,
  type CreateStaffRequest,
  type EmploymentFilter,
  type LockAccountRequest,
  type MarkLeftRequest,
  type ReinstateRequest,
  type StaffListQuery,
  type StaffListResult,
  type StaffUser,
  type UnlockAccountRequest,
  type UpdateStaffProfileRequest,
} from '../types'
import {
  normalizeOptional,
  validateCreateStaff,
  validateDate,
  validateRoles,
  validateUpdateProfile,
} from '../validation'

/**
 * DỮ LIỆU DEMO + MÔ PHỎNG BACKEND cho module Người dùng/Nhân viên.
 * Không phải số liệu thật. Mock đóng vai server: kiểm tra quyền, phiên bản, và các quy tắc BR-26.
 * Mã lỗi nghiệp vụ bên dưới là mã TẠM của mock, chưa có trong backend; giao diện chỉ hiển thị `message`.
 */
export const MOCK_ERROR_CODES = {
  versionConflict: 'CONFLICT',
  usernameTaken: 'USERNAME_TAKEN',
  selfAction: 'SELF_ACTION_FORBIDDEN',
  lastAdmin: 'LAST_ADMIN_REQUIRED',
  staffLeft: 'STAFF_ALREADY_LEFT',
  notLeft: 'STAFF_NOT_LEFT',
  noChange: 'NO_CHANGE',
  notFound: 'NOT_FOUND',
} as const

const LATENCY_MS = 320

function seed(): StaffUser[] {
  const base = {
    phone: null,
    email: null,
    mustChangePassword: false,
    leftDate: null,
    accountStatus: 'ACTIVE',
    employmentStatus: 'DANG_LAM',
    version: 0,
  } as const
  return [
    { ...base, id: 'demo-admin', username: 'admin', fullName: 'Quản trị viên', roles: ['ADMIN'], hiredDate: '2024-01-02', lastLoginAt: '2026-12-08T23:10:00Z' },
    { ...base, id: 'demo-ltc', username: 'ltc', fullName: 'Lê Thị C', roles: ['MANAGER'], phone: '0901 234 567', hiredDate: '2025-01-10', lastLoginAt: '2026-12-08T22:40:00Z' },
    { ...base, id: 'demo-nva', username: 'nva', fullName: 'Nguyễn Văn A', roles: ['STAFF'], phone: '0912 345 678', hiredDate: '2026-03-01', lastLoginAt: '2026-12-08T01:20:00Z' },
    { ...base, id: 'demo-tvb', username: 'tvb', fullName: 'Trần Văn B', roles: ['SHIPPER'], phone: '0987 654 321', hiredDate: '2026-05-15', lastLoginAt: '2026-12-08T10:05:00Z' },
    { ...base, id: 'demo-hte', username: 'hte', fullName: 'Hoàng Thị E', roles: ['STAFF'], hiredDate: '2025-08-20', accountStatus: 'LOCKED', lastLoginAt: '2026-10-30T03:00:00Z' },
    { ...base, id: 'demo-dvf', username: 'dvf', fullName: 'Đỗ Văn F', roles: ['SHIPPER'], phone: '0933 111 222', hiredDate: '2025-11-03', lastLoginAt: '2026-12-07T09:30:00Z' },
    { ...base, id: 'demo-vtg', username: 'vtg', fullName: 'Vũ Thị G', roles: ['STAFF'], email: 'vtg@example.vn', hiredDate: '2026-06-12', lastLoginAt: '2026-12-08T02:15:00Z' },
    { ...base, id: 'demo-dvi', username: 'dvi', fullName: 'Đặng Văn I', roles: ['STAFF'], hiredDate: '2026-09-01', mustChangePassword: true, lastLoginAt: null },
    { ...base, id: 'demo-ntk', username: 'ntk', fullName: 'Ngô Thị K', roles: ['STAFF'], hiredDate: '2024-07-18', lastLoginAt: '2026-12-08T03:45:00Z' },
    { ...base, id: 'demo-pvl', username: 'pvl', fullName: 'Phan Văn L', roles: ['SHIPPER'], phone: '0944 555 666', hiredDate: '2025-04-05', lastLoginAt: '2026-12-06T08:00:00Z' },
    { ...base, id: 'demo-pvd', username: 'pvd', fullName: 'Phạm Văn D', roles: ['SHIPPER'], hiredDate: '2025-02-02', employmentStatus: 'DA_NGHI', accountStatus: 'LOCKED', leftDate: '2026-09-30', lastLoginAt: '2026-09-29T09:00:00Z' },
    { ...base, id: 'demo-bvh', username: 'bvh', fullName: 'Bùi Văn H', roles: ['STAFF'], hiredDate: '2024-03-11', employmentStatus: 'DA_NGHI', accountStatus: 'LOCKED', leftDate: '2025-12-31', lastLoginAt: '2025-12-30T04:00:00Z' },
  ]
}

let store: StaffUser[] = seed()
/** Người đang thao tác (backend thật suy ra từ token). Hook `useStaffViewer` cập nhật giá trị này. */
let actorId: string | null = null

export function setMockActor(id: string | null): void {
  actorId = id
}

/** Dùng cho kiểm thử/làm mới demo. */
export function resetStaffMock(): void {
  store = seed()
}

const clone = (user: StaffUser): StaffUser => ({ ...user, roles: [...user.roles] })

function fail(status: number, code: string, message: string, fieldErrors?: FieldErrors): never {
  throw new ApiError({ status, code, message, fieldErrors })
}

function wait(signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(new DOMException('Aborted', 'AbortError'))
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort)
      resolve()
    }, LATENCY_MS)
    const onAbort = () => {
      clearTimeout(timer)
      reject(new DOMException('Aborted', 'AbortError'))
    }
    signal?.addEventListener('abort', onAbort, { once: true })
  })
}

const isActiveAdmin = (user: StaffUser) =>
  user.roles.includes('ADMIN') && user.accountStatus === 'ACTIVE' && user.employmentStatus === 'DANG_LAM'

/** Ghi: phải là ADMIN đang hoạt động (USER_WRITE). Mô phỏng 401/403 của backend. */
function requireWriter(): StaffUser {
  if (actorId === null) fail(401, 'UNAUTHENTICATED', 'Chưa đăng nhập hoặc phiên đăng nhập đã hết hạn')
  const actor = store.find((user) => user.id === actorId)
  if (!actor || !isActiveAdmin(actor)) fail(403, 'FORBIDDEN', 'Bạn không có quyền thực hiện thao tác này')
  return actor
}

/** Đọc: ADMIN hoặc MANAGER đang hoạt động (USER_READ). */
function requireReader(): void {
  if (actorId === null) fail(401, 'UNAUTHENTICATED', 'Chưa đăng nhập hoặc phiên đăng nhập đã hết hạn')
  const actor = store.find((user) => user.id === actorId)
  const allowed = actor && actor.accountStatus === 'ACTIVE' && actor.employmentStatus === 'DANG_LAM' &&
    (actor.roles.includes('ADMIN') || actor.roles.includes('MANAGER'))
  if (!allowed) fail(403, 'FORBIDDEN', 'Bạn không có quyền thực hiện thao tác này')
}

function findTarget(id: string, version: number): StaffUser {
  const user = store.find((candidate) => candidate.id === id)
  if (!user) fail(404, MOCK_ERROR_CODES.notFound, 'Không tìm thấy nhân viên này.')
  if (user.version !== version) {
    fail(409, MOCK_ERROR_CODES.versionConflict, 'Hồ sơ vừa được người khác thay đổi. Hãy tải lại danh sách rồi thử lại.')
  }
  return user
}

function commit(user: StaffUser, patch: Partial<StaffUser>): StaffUser {
  const next: StaffUser = { ...user, ...patch, version: user.version + 1 }
  store = store.map((candidate) => (candidate.id === user.id ? next : candidate))
  return clone(next)
}

function refuseSelf(actor: StaffUser, target: StaffUser, what: string): void {
  if (actor.id === target.id) {
    fail(403, MOCK_ERROR_CODES.selfAction, `Bạn không thể tự ${what} tài khoản của chính mình.`)
  }
}

function refuseLastAdmin(target: StaffUser, what: string): void {
  if (isActiveAdmin(target) && store.filter(isActiveAdmin).length <= 1) {
    fail(
      422,
      MOCK_ERROR_CODES.lastAdmin,
      `Không thể ${what}: hệ thống phải luôn còn ít nhất một Chủ cửa hàng (ADMIN) đang hoạt động. Hãy gán ADMIN cho người khác trước.`,
    )
  }
}

function refuseLeft(target: StaffUser, what: string): void {
  if (target.employmentStatus === 'DA_NGHI') {
    fail(422, MOCK_ERROR_CODES.staffLeft, `Nhân viên đã nghỉ việc, không thể ${what}. Hãy mở lại hồ sơ trước.`)
  }
}

function checkReason(reason: string | null, required: boolean): string | null {
  const value = reason === null ? null : normalizeOptional(reason)
  if (required && value === null) fail(400, 'VALIDATION_ERROR', 'Dữ liệu không hợp lệ', { reason: 'Vui lòng nhập lý do' })
  if (value !== null && value.length > MAX_REASON_LENGTH) {
    fail(400, 'VALIDATION_ERROR', 'Dữ liệu không hợp lệ', { reason: `Lý do tối đa ${MAX_REASON_LENGTH} ký tự` })
  }
  return value
}

function normalizeForSearch(value: string): string {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').toLowerCase()
}

function matchesBase(user: StaffUser, query: StaffListQuery): boolean {
  const needle = normalizeForSearch(query.search.trim())
  if (needle !== '') {
    const haystack = normalizeForSearch(`${user.fullName} ${user.username} ${user.phone ?? ''}`)
    if (!haystack.includes(needle)) return false
  }
  if (query.role !== 'ALL' && !user.roles.includes(query.role as Role)) return false
  if (query.account !== 'ALL' && user.accountStatus !== query.account) return false
  return true
}

export const staffMockAdapter: StaffService = {
  async list(query, signal) {
    await wait(signal)
    requireReader()
    const base = store.filter((user) => matchesBase(user, query))
    const counts: Record<EmploymentFilter, number> = {
      ALL: base.length,
      DANG_LAM: base.filter((user) => user.employmentStatus === 'DANG_LAM').length,
      DA_NGHI: base.filter((user) => user.employmentStatus === 'DA_NGHI').length,
    }
    const filtered = base
      .filter((user) => query.employment === 'ALL' || user.employmentStatus === query.employment)
      .sort((a, b) => {
        if (a.employmentStatus !== b.employmentStatus) return a.employmentStatus === 'DANG_LAM' ? -1 : 1
        return a.fullName.localeCompare(b.fullName, 'vi')
      })
    const start = (Math.max(query.page, 1) - 1) * query.pageSize
    const result: StaffListResult = {
      items: filtered.slice(start, start + query.pageSize).map(clone),
      total: filtered.length,
      counts,
    }
    return result
  },

  async create(request: CreateStaffRequest) {
    await wait()
    requireWriter()
    const errors = validateCreateStaff(request)
    const username = request.username.trim()
    if (!errors.username && store.some((user) => user.username.toLowerCase() === username.toLowerCase())) {
      fail(409, MOCK_ERROR_CODES.usernameTaken, 'Tên đăng nhập đã tồn tại', { username: 'Tên đăng nhập đã tồn tại' })
    }
    if (Object.keys(errors).length > 0) fail(400, 'VALIDATION_ERROR', 'Dữ liệu không hợp lệ', errors)
    const created: StaffUser = {
      id: `demo-${Math.random().toString(36).slice(2, 10)}`,
      username,
      fullName: request.fullName.trim(),
      phone: request.phone,
      email: request.email,
      roles: [...request.roles],
      accountStatus: 'ACTIVE',
      employmentStatus: 'DANG_LAM',
      hiredDate: request.hiredDate,
      leftDate: null,
      // Giả định giống tài khoản admin seed: tài khoản mới phải đổi mật khẩu ở lần đăng nhập đầu.
      mustChangePassword: true,
      lastLoginAt: null,
      version: 0,
    }
    store = [...store, created]
    return clone(created)
  },

  async updateProfile(id: string, request: UpdateStaffProfileRequest) {
    await wait()
    requireWriter()
    const errors = validateUpdateProfile(request)
    if (Object.keys(errors).length > 0) fail(400, 'VALIDATION_ERROR', 'Dữ liệu không hợp lệ', errors)
    const target = findTarget(id, request.version)
    return commit(target, {
      fullName: request.fullName.trim(),
      phone: request.phone,
      email: request.email,
      hiredDate: request.hiredDate,
    })
  },

  async changeRoles(id: string, request: ChangeRolesRequest) {
    await wait()
    const actor = requireWriter()
    const rolesError = validateRoles(request.roles)
    if (rolesError) fail(400, 'VALIDATION_ERROR', 'Dữ liệu không hợp lệ', { roles: rolesError })
    checkReason(request.reason, REASON_REQUIRED.roles)
    const target = findTarget(id, request.version)
    refuseSelf(actor, target, 'đổi vai trò cho')
    refuseLeft(target, 'đổi vai trò')
    const same = target.roles.length === request.roles.length && request.roles.every((role) => target.roles.includes(role))
    if (same) fail(422, MOCK_ERROR_CODES.noChange, 'Vai trò mới trùng với vai trò hiện tại.')
    if (!request.roles.includes('ADMIN')) refuseLastAdmin(target, 'hạ vai trò của tài khoản này')
    return commit(target, { roles: [...request.roles] })
  },

  async lockAccount(id: string, request: LockAccountRequest) {
    await wait()
    const actor = requireWriter()
    checkReason(request.reason, REASON_REQUIRED.lock)
    const target = findTarget(id, request.version)
    refuseSelf(actor, target, 'khóa')
    refuseLeft(target, 'khóa tài khoản')
    if (target.accountStatus === 'LOCKED') fail(422, MOCK_ERROR_CODES.noChange, 'Tài khoản này đã bị khóa.')
    refuseLastAdmin(target, 'khóa tài khoản này')
    return commit(target, { accountStatus: 'LOCKED' })
  },

  async unlockAccount(id: string, request: UnlockAccountRequest) {
    await wait()
    requireWriter()
    const target = findTarget(id, request.version)
    refuseLeft(target, 'mở khóa tài khoản')
    if (target.accountStatus === 'ACTIVE') fail(422, MOCK_ERROR_CODES.noChange, 'Tài khoản này đang hoạt động.')
    return commit(target, { accountStatus: 'ACTIVE' })
  },

  async markLeft(id: string, request: MarkLeftRequest) {
    await wait()
    const actor = requireWriter()
    const dateError = validateDate(request.leftDate, 'ngày nghỉ việc')
    if (dateError) fail(400, 'VALIDATION_ERROR', 'Dữ liệu không hợp lệ', { leftDate: dateError })
    checkReason(request.reason, REASON_REQUIRED.leave)
    const target = findTarget(id, request.version)
    refuseSelf(actor, target, 'cho nghỉ việc')
    refuseLeft(target, 'cho nghỉ việc lần nữa')
    if (target.hiredDate && request.leftDate < target.hiredDate) {
      fail(400, 'VALIDATION_ERROR', 'Dữ liệu không hợp lệ', { leftDate: 'Ngày nghỉ việc không được trước ngày vào làm' })
    }
    refuseLastAdmin(target, 'cho tài khoản này nghỉ việc')
    // BR-26: giữ nguyên hồ sơ và lịch sử; tự khóa đăng nhập.
    return commit(target, { employmentStatus: 'DA_NGHI', leftDate: request.leftDate, accountStatus: 'LOCKED' })
  },

  async reinstate(id: string, request: ReinstateRequest) {
    await wait()
    requireWriter()
    checkReason(request.reason, REASON_REQUIRED.reinstate)
    const target = findTarget(id, request.version)
    if (target.employmentStatus !== 'DA_NGHI') {
      fail(422, MOCK_ERROR_CODES.notLeft, 'Nhân viên này đang làm việc, không cần mở lại.')
    }
    return commit(target, {
      employmentStatus: 'DANG_LAM',
      leftDate: null,
      accountStatus: request.unlockAccount ? 'ACTIVE' : 'LOCKED',
    })
  },
}
