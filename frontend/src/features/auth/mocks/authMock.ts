import { ApiError } from '../../../shared/api/ApiError'
import type { AuthService } from '../services/authService'
import { sessionStore } from '../sessionStore'
import type { AuthUser, TokenResponse } from '../types'

/**
 * TÀI KHOẢN VÀ PHIÊN DEMO cho `VITE_USE_MOCK=true`. Không phải dữ liệu thật; mật khẩu dưới đây chỉ là mật khẩu demo.
 * Mock mô phỏng đúng hành vi backend đã đọc từ source: refresh token dùng một lần (dùng lại => thu hồi mọi phiên),
 * đổi mật khẩu thu hồi mọi phiên cũ và trả cặp token mới, `mustChangePassword` chặn mọi API ngoài me/đổi mật khẩu/đăng xuất.
 * Id trùng với mock của module Người dùng để hai phần dùng chung được tài khoản.
 *
 * "Máy chủ giả" lưu ở localStorage (`MOCK_STATE_KEY`) để sống qua lần tải lại trang: refresh token, bộ đếm và
 * verifier (PBKDF2 + salt) của mật khẩu đã đổi. Access token chỉ nằm trong bộ nhớ. Không lưu mật khẩu dạng thô.
 */

/** Quyền theo seed V2 của backend (migration V2__seed_roles_permissions_admin.sql). */
const PERMISSIONS: Record<string, readonly string[]> = {
  ADMIN: [
    'USER_READ', 'USER_WRITE', 'SETTING_READ', 'SETTING_WRITE', 'PRICE_READ', 'PRICE_WRITE', 'CATALOG_READ', 'CATALOG_WRITE',
    'CUSTOMER_READ', 'CUSTOMER_WRITE', 'INVENTORY_READ', 'INVENTORY_WRITE', 'SHELL_READ', 'SHELL_WRITE', 'DEPOSIT_REFUND',
    'ORDER_READ', 'ORDER_WRITE', 'ORDER_CANCEL', 'DELIVERY_ASSIGN', 'MY_DELIVERY_READ', 'PAYMENT_READ', 'PAYMENT_WRITE',
    'INVOICE_READ', 'INVOICE_PRINT', 'REPORT_READ', 'AUDIT_READ', 'NOTIFICATION_READ',
  ],
  MANAGER: [
    'USER_READ', 'PRICE_READ', 'CATALOG_READ', 'CATALOG_WRITE', 'CUSTOMER_READ', 'CUSTOMER_WRITE', 'INVENTORY_READ',
    'INVENTORY_WRITE', 'SHELL_READ', 'SHELL_WRITE', 'DEPOSIT_REFUND', 'ORDER_READ', 'ORDER_WRITE', 'ORDER_CANCEL',
    'DELIVERY_ASSIGN', 'MY_DELIVERY_READ', 'PAYMENT_READ', 'PAYMENT_WRITE', 'INVOICE_READ', 'INVOICE_PRINT',
    'REPORT_READ', 'NOTIFICATION_READ',
  ],
  STAFF: [
    'PRICE_READ', 'CATALOG_READ', 'CUSTOMER_READ', 'CUSTOMER_WRITE', 'INVENTORY_READ', 'SHELL_READ', 'SHELL_WRITE',
    'ORDER_READ', 'ORDER_WRITE', 'DELIVERY_ASSIGN', 'PAYMENT_READ', 'PAYMENT_WRITE', 'INVOICE_READ', 'INVOICE_PRINT',
    'NOTIFICATION_READ',
  ],
  SHIPPER: ['CUSTOMER_READ', 'SHELL_READ', 'SHELL_WRITE', 'ORDER_READ', 'MY_DELIVERY_READ', 'PAYMENT_WRITE', 'INVOICE_READ'],
}

interface DemoAccount {
  id: string
  username: string
  fullName: string
  role: string
  password: string
  mustChangePassword: boolean
  /** `true` khi tài khoản bị khóa/đã nghỉ việc. */
  disabled: boolean
}

function seedAccounts(): DemoAccount[] {
  return [
    { id: 'demo-admin', username: 'admin', fullName: 'Quản trị viên', role: 'ADMIN', password: 'Admin@123', mustChangePassword: true, disabled: false },
    { id: 'demo-ltc', username: 'ltc', fullName: 'Lê Thị C', role: 'MANAGER', password: 'Demo@1234', mustChangePassword: false, disabled: false },
    { id: 'demo-nva', username: 'nva', fullName: 'Nguyễn Văn A', role: 'STAFF', password: 'Demo@1234', mustChangePassword: false, disabled: false },
    { id: 'demo-tvb', username: 'tvb', fullName: 'Trần Văn B', role: 'SHIPPER', password: 'Demo@1234', mustChangePassword: false, disabled: false },
    { id: 'demo-hte', username: 'hte', fullName: 'Hoàng Thị E', role: 'STAFF', password: 'Demo@1234', mustChangePassword: false, disabled: true },
  ]
}

/** Danh sách hiển thị trên trang đăng nhập khi chạy mock. */
export const DEMO_LOGINS: readonly { username: string; password: string; note: string }[] = [
  { username: 'admin', password: 'Admin@123', note: 'ADMIN · bắt buộc đổi mật khẩu lần đầu' },
  { username: 'ltc', password: 'Demo@1234', note: 'MANAGER' },
  { username: 'nva', password: 'Demo@1234', note: 'STAFF' },
  { username: 'tvb', password: 'Demo@1234', note: 'SHIPPER (không có quyền xem thông báo)' },
  { username: 'hte', password: 'Demo@1234', note: 'Tài khoản đã khóa' },
]

export const MOCK_STATE_KEY = 'GiaHuyGas.auth.mockState.v1'
const PBKDF2_ITERATIONS = 100_000

interface RefreshEntry {
  userId: string
  revoked: boolean
}

interface PasswordVerifier {
  salt: string
  hash: string
}

interface MockState {
  counter: number
  refreshTokens: Map<string, RefreshEntry>
  /** Chỉ có tài khoản đã đổi mật khẩu. */
  passwords: Map<string, PasswordVerifier>
}

const emptyState = (): MockState => ({ counter: 0, refreshTokens: new Map(), passwords: new Map() })

/** token → id. Chỉ trong bộ nhớ. */
let accessTokens = new Map<string, string>()
/** Mật khẩu đã đổi khi trình duyệt không có Web Crypto: chỉ trong bộ nhớ, mất khi tải lại. */
let volatilePasswords = new Map<string, string>()
/** Bản dự phòng khi không dùng được localStorage. */
let memoryState = emptyState()
let storageWriteFailed = false

export function resetAuthMock(): void {
  accessTokens = new Map()
  volatilePasswords = new Map()
  memoryState = emptyState()
  storageWriteFailed = false
  try {
    window.localStorage.removeItem(MOCK_STATE_KEY)
  } catch {
    // Trình duyệt chặn lưu trữ: không có gì để xóa.
  }
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null

function isEntryList<T>(value: unknown, isValue: (item: unknown) => item is T): value is [string, T][] {
  return Array.isArray(value) && value.every((e) => Array.isArray(e) && e.length === 2 && typeof e[0] === 'string' && isValue(e[1]))
}

const isRefreshEntry = (value: unknown): value is RefreshEntry =>
  isRecord(value) && typeof value.userId === 'string' && typeof value.revoked === 'boolean'

const isVerifier = (value: unknown): value is PasswordVerifier =>
  isRecord(value) &&
  typeof value.salt === 'string' && /^[0-9a-f]{32}$/.test(value.salt) &&
  typeof value.hash === 'string' && /^[0-9a-f]{64}$/.test(value.hash)

/** `null` nếu dữ liệu hỏng hoặc khác phiên bản. */
function parseState(raw: string): MockState | null {
  try {
    const data: unknown = JSON.parse(raw)
    if (!isRecord(data) || data.version !== 1) return null
    const { counter, refreshTokens, passwords } = data
    if (typeof counter !== 'number' || !Number.isSafeInteger(counter) || counter < 0) return null
    if (!isEntryList(refreshTokens, isRefreshEntry) || !isEntryList(passwords, isVerifier)) return null
    return { counter, refreshTokens: new Map(refreshTokens), passwords: new Map(passwords) }
  } catch {
    return null
  }
}

/** Đọc lại trước mỗi thao tác để các tab dùng chung một trạng thái. */
function loadState(): MockState {
  if (storageWriteFailed) return memoryState
  try {
    const raw = window.localStorage.getItem(MOCK_STATE_KEY)
    if (raw === null) return (memoryState = emptyState())
    const parsed = parseState(raw)
    // Dữ liệu hỏng: chỉ xóa trạng thái mock, token cũ sẽ bị từ chối và phiên về trạng thái chưa đăng nhập.
    if (!parsed) window.localStorage.removeItem(MOCK_STATE_KEY)
    return (memoryState = parsed ?? emptyState())
  } catch {
    return memoryState
  }
}

function saveState(state: MockState): void {
  memoryState = state
  try {
    window.localStorage.setItem(
      MOCK_STATE_KEY,
      JSON.stringify({ version: 1, counter: state.counter, refreshTokens: [...state.refreshTokens], passwords: [...state.passwords] }),
    )
    storageWriteFailed = false
  } catch {
    storageWriteFailed = true
  }
}

const toHex = (bytes: Uint8Array) => Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
const fromHex = (hex: string) => Uint8Array.from(hex.match(/../g) ?? [], (pair) => Number.parseInt(pair, 16))

async function derive(password: string, salt: Uint8Array<ArrayBuffer>): Promise<string> {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: PBKDF2_ITERATIONS }, key, 256)
  return toHex(new Uint8Array(bits))
}

/** `null` khi không có Web Crypto (ví dụ mở bằng http:// qua IP trong mạng LAN). */
async function createVerifier(password: string): Promise<PasswordVerifier | null> {
  try {
    const salt = crypto.getRandomValues(new Uint8Array(16))
    return { salt: toHex(salt), hash: await derive(password, salt) }
  } catch {
    return null
  }
}

async function passwordMatches(account: DemoAccount, password: string): Promise<boolean> {
  const volatile = volatilePasswords.get(account.id)
  if (volatile !== undefined) return volatile === password
  const verifier = loadState().passwords.get(account.id)
  if (!verifier) return account.password === password
  try {
    return (await derive(password, fromHex(verifier.salt))) === verifier.hash
  } catch {
    return false
  }
}

/** Dữ liệu seed cộng với thay đổi đã lưu: đã đổi mật khẩu thì không còn bị bắt đổi. */
function findAccount(state: MockState, match: (account: DemoAccount) => boolean): DemoAccount | undefined {
  const account = seedAccounts().find(match)
  if (account && (state.passwords.has(account.id) || volatilePasswords.has(account.id))) account.mustChangePassword = false
  return account
}

const LATENCY_MS = 250
const wait = () => new Promise<void>((resolve) => setTimeout(resolve, LATENCY_MS))

function fail(status: number, code: string, message: string, fieldErrors?: Record<string, string>): never {
  throw new ApiError({ status, code, message, fieldErrors })
}

function toUser(account: DemoAccount): AuthUser {
  return {
    id: account.id,
    username: account.username,
    fullName: account.fullName,
    roles: [account.role],
    permissions: PERMISSIONS[account.role] ?? [],
    mustChangePassword: account.mustChangePassword,
  }
}

function issue(state: MockState, account: DemoAccount): TokenResponse {
  state.counter += 1
  const accessToken = `mock-access-${state.counter}`
  const refreshToken = `mock-refresh-${state.counter}`
  accessTokens.set(accessToken, account.id)
  state.refreshTokens.set(refreshToken, { userId: account.id, revoked: false })
  saveState(state)
  return {
    accessToken,
    refreshToken,
    tokenType: 'Bearer',
    expiresIn: 900,
    mustChangePassword: account.mustChangePassword,
    user: toUser(account),
  }
}

function revokeAll(state: MockState, userId: string): void {
  for (const entry of state.refreshTokens.values()) if (entry.userId === userId) entry.revoked = true
  for (const [token, id] of accessTokens) if (id === userId) accessTokens.delete(token)
}

/** Người gọi hiện tại theo access token trong phiên; 401 nếu token không còn hiệu lực. */
function currentAccount(state: MockState): DemoAccount {
  const token = sessionStore.getAccessToken()
  const id = token ? accessTokens.get(token) : undefined
  const account = id ? findAccount(state, (candidate) => candidate.id === id) : undefined
  if (!account) fail(401, 'UNAUTHENTICATED', 'Chưa đăng nhập hoặc phiên đăng nhập đã hết hạn')
  return account
}

export const authMockAdapter: AuthService = {
  async login({ username, password }) {
    await wait()
    const matchesName = (candidate: DemoAccount) => candidate.username.toLowerCase() === username.trim().toLowerCase()
    const found = findAccount(loadState(), matchesName)
    if (!found || !(await passwordMatches(found, password))) fail(401, 'INVALID_CREDENTIALS', 'Tên đăng nhập hoặc mật khẩu không đúng')
    if (found.disabled) fail(403, 'ACCOUNT_DISABLED', 'Tài khoản đã bị khóa hoặc nhân viên đã nghỉ việc')
    // Đọc lại sau bước băm (bất đồng bộ) để không ghi đè thay đổi xảy ra trong lúc chờ.
    const state = loadState()
    return issue(state, findAccount(state, matchesName) ?? found)
  },

  async refresh(refreshToken) {
    await wait()
    const state = loadState()
    const stored = state.refreshTokens.get(refreshToken)
    if (!stored) fail(401, 'REFRESH_TOKEN_INVALID', 'Refresh token không hợp lệ')
    if (stored.revoked) {
      revokeAll(state, stored.userId)
      saveState(state)
      fail(401, 'REFRESH_TOKEN_REUSED', 'Phiên đăng nhập không còn hiệu lực, vui lòng đăng nhập lại')
    }
    const account = findAccount(state, (candidate) => candidate.id === stored.userId)
    if (!account || account.disabled) fail(403, 'ACCOUNT_DISABLED', 'Tài khoản đã bị khóa hoặc nhân viên đã nghỉ việc')
    stored.revoked = true
    return issue(state, account)
  },

  async logout(refreshToken) {
    await wait()
    const state = loadState()
    const stored = state.refreshTokens.get(refreshToken)
    if (stored) {
      stored.revoked = true
      saveState(state)
    }
  },

  async me() {
    await wait()
    return toUser(currentAccount(loadState()))
  },

  async changePassword({ currentPassword, newPassword }) {
    await wait()
    const caller = currentAccount(loadState())
    if (!(await passwordMatches(caller, currentPassword))) fail(422, 'CURRENT_PASSWORD_WRONG', 'Mật khẩu hiện tại không đúng')
    if (newPassword.length < 8 || newPassword.length > 100) {
      fail(400, 'VALIDATION_ERROR', 'Dữ liệu không hợp lệ', { newPassword: 'Mật khẩu mới từ 8 đến 100 ký tự' })
    }
    if (!/\p{L}/u.test(newPassword) || !/\d/.test(newPassword)) {
      fail(422, 'WEAK_PASSWORD', 'Mật khẩu mới phải gồm cả chữ và số')
    }
    if (currentPassword === newPassword) fail(422, 'PASSWORD_UNCHANGED', 'Mật khẩu mới phải khác mật khẩu hiện tại')
    const verifier = await createVerifier(newPassword)
    const state = loadState()
    const account = currentAccount(state)
    if (verifier) {
      volatilePasswords.delete(account.id)
      state.passwords.set(account.id, verifier)
    } else {
      // Không lưu gì về lần đổi này: sau khi tải lại, tài khoản trở về seed một cách nhất quán.
      state.passwords.delete(account.id)
      volatilePasswords.set(account.id, newPassword)
    }
    account.mustChangePassword = false
    revokeAll(state, account.id)
    return issue(state, account)
  },
}