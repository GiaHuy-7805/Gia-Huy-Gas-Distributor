import { ApiError } from '../../../shared/api/ApiError'
import type { AuthService } from '../services/authService'
import { sessionStore } from '../sessionStore'
import type { AuthUser, TokenResponse } from '../types'

const PERMISSIONS: Record<string, readonly string[]> = {
  ADMIN: [
    'USER_READ', 'USER_WRITE', 'SETTING_READ', 'SETTING_WRITE', 'STORE_PROFILE_READ', 'STORE_PROFILE_WRITE',
    'SHELL_PRICE_READ', 'SHELL_PRICE_WRITE', 'PRICE_READ', 'PRICE_WRITE', 'CUSTOMER_PRICE_READ', 'CUSTOMER_PRICE_WRITE',
    'CATALOG_READ', 'CATEGORY_WRITE', 'BRAND_WRITE', 'BRAND_DELETE', 'PRODUCT_WRITE', 'PRODUCT_DELETE',
    'CUSTOMER_READ', 'CUSTOMER_WRITE', 'CUSTOMER_DEBT_MODE_WRITE', 'INVENTORY_READ', 'INVENTORY_WRITE', 'SHELL_READ', 'SHELL_WRITE',
    'DELIVERY_PERSON_READ', 'DELIVERY_PERSON_WRITE', 'DELIVERY_ASSIGN', 'ORDER_READ', 'ORDER_WRITE', 'ORDER_CANCEL',
    'PAYMENT_READ', 'PAYMENT_WRITE', 'INVOICE_READ', 'INVOICE_PRINT', 'REPORT_READ', 'AUDIT_READ', 'NOTIFICATION_READ',
  ],
  MANAGER: [
    'USER_READ', 'SETTING_READ', 'STORE_PROFILE_READ', 'SHELL_PRICE_READ', 'PRICE_READ',
    'CUSTOMER_PRICE_READ', 'CUSTOMER_PRICE_WRITE', 'CATALOG_READ', 'BRAND_WRITE', 'PRODUCT_WRITE',
    'CUSTOMER_READ', 'CUSTOMER_WRITE', 'INVENTORY_READ', 'INVENTORY_WRITE', 'SHELL_READ', 'SHELL_WRITE',
    'DELIVERY_PERSON_READ', 'DELIVERY_ASSIGN', 'ORDER_READ', 'ORDER_WRITE', 'ORDER_CANCEL',
    'PAYMENT_READ', 'PAYMENT_WRITE', 'INVOICE_READ', 'INVOICE_PRINT', 'REPORT_READ', 'NOTIFICATION_READ',
  ],
}

interface DemoAccount {
  id: string
  username: string
  fullName: string
  role: string
  password: string
  mustChangePassword: boolean
  disabled: boolean
}

function seedAccounts(): DemoAccount[] {
  return [
    { id: 'demo-admin', username: 'admin', fullName: 'Quản trị viên', role: 'ADMIN', password: 'Admin@123', mustChangePassword: true, disabled: false },
    { id: 'demo-ltc', username: 'ltc', fullName: 'Lê Thị C', role: 'MANAGER', password: 'Demo@1234', mustChangePassword: false, disabled: false },
  ]
}

export const DEMO_LOGINS: readonly { username: string; password: string; note: string }[] = [
  { username: 'admin', password: 'Admin@123', note: 'ADMIN · bắt buộc đổi mật khẩu lần đầu' },
  { username: 'ltc', password: 'Demo@1234', note: 'MANAGER' },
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
  passwords: Map<string, PasswordVerifier>
}

const emptyState = (): MockState => ({ counter: 0, refreshTokens: new Map(), passwords: new Map() })

let accessTokens = new Map<string, string>()
let volatilePasswords = new Map<string, string>()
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

function loadState(): MockState {
  if (storageWriteFailed) return memoryState
  try {
    const raw = window.localStorage.getItem(MOCK_STATE_KEY)
    if (raw === null) return (memoryState = emptyState())
    const parsed = parseState(raw)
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
    if (found.disabled) fail(403, 'ACCOUNT_DISABLED', 'Tài khoản đã bị khóa')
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
    if (!account || account.disabled) fail(403, 'ACCOUNT_DISABLED', 'Tài khoản đã bị khóa')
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
      state.passwords.delete(account.id)
      volatilePasswords.set(account.id, newPassword)
    }
    account.mustChangePassword = false
    revokeAll(state, account.id)
    return issue(state, account)
  },
}