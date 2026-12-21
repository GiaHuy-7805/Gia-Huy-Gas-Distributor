// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const STATE_KEY = 'GiaHuyGas.auth.mockState.v1'
const LIVE_KEY = 'GiaHuyGas.auth.refreshToken.live'
const ADMIN = { username: 'admin', password: 'Admin@123' }
const MANAGER = { username: 'ltc', password: 'Demo@1234' }
const NEW_PASSWORD = 'Matkhau2026'

/** Mô phỏng tải lại trang: module được nạp lại (mất bộ nhớ), localStorage giữ nguyên. */
async function loadPage() {
  vi.resetModules()
  const mock = await import('./authMock')
  const { sessionStore } = await import('../sessionStore')
  return { auth: mock.authMockAdapter, reset: mock.resetAuthMock, sessionStore }
}

async function signIn(credentials: { username: string; password: string }) {
  const page = await loadPage()
  const tokens = await page.auth.login(credentials)
  page.sessionStore.setTokens(tokens)
  return { ...page, tokens }
}

async function restore() {
  const page = await loadPage()
  const tokens = await page.auth.refresh(page.sessionStore.getRefreshToken() as string)
  page.sessionStore.setTokens(tokens)
  return { ...page, tokens }
}

beforeEach(() => window.localStorage.clear())
afterEach(() => vi.unstubAllGlobals())

describe('mock auth giữ trạng thái qua lần tải lại', () => {
  it('login → tải lại → refresh thành công → me() đúng người dùng', async () => {
    const first = await signIn(MANAGER)
    const page = await loadPage()
    expect(page.sessionStore.getAccessToken()).toBeNull()
    const tokens = await page.auth.refresh(page.sessionStore.getRefreshToken() as string)
    page.sessionStore.setTokens(tokens)
    expect(tokens.refreshToken).not.toBe(first.tokens.refreshToken)
    await expect(page.auth.me()).resolves.toMatchObject({ username: 'ltc', roles: ['MANAGER'] })
    expect(window.localStorage.getItem(STATE_KEY)).not.toContain('mock-access')
  })

  it('đã đăng xuất → tải lại → token cũ không khôi phục được', async () => {
    const first = await signIn(MANAGER)
    await first.auth.logout(first.tokens.refreshToken)
    const page = await loadPage()
    await expect(page.auth.refresh(first.tokens.refreshToken)).rejects.toMatchObject({ status: 401 })
  })

  it('dùng lại refresh token sau khi tải lại → thu hồi mọi phiên', async () => {
    const first = await signIn(MANAGER)
    const second = await restore()
    const page = await loadPage()
    await expect(page.auth.refresh(first.tokens.refreshToken)).rejects.toMatchObject({ code: 'REFRESH_TOKEN_REUSED' })
    const after = await loadPage()
    await expect(after.auth.refresh(second.tokens.refreshToken)).rejects.toMatchObject({ status: 401 })
  })

  it.each([
    'khong-phai-json{',
    'null',
    '{"version":2}',
    '{"version":1,"counter":1,"refreshTokens":[null],"passwords":[]}',
  ])('trạng thái hỏng (%s) → chỉ xóa trạng thái mock, không khôi phục phiên', async (raw) => {
    const first = await signIn(MANAGER)
    window.localStorage.setItem(STATE_KEY, raw)
    window.localStorage.setItem(LIVE_KEY, 'token-that')
    const page = await loadPage()
    await expect(page.auth.refresh(first.tokens.refreshToken)).rejects.toMatchObject({ code: 'REFRESH_TOKEN_INVALID' })
    expect(window.localStorage.getItem(STATE_KEY)).toBeNull()
    expect(window.localStorage.getItem(LIVE_KEY)).toBe('token-that')
  })

  it('đổi mật khẩu vẫn hiệu lực sau khi tải lại và không lưu mật khẩu thô', async () => {
    const first = await signIn(ADMIN)
    expect(first.tokens.mustChangePassword).toBe(true)
    await first.auth.changePassword({ currentPassword: ADMIN.password, newPassword: NEW_PASSWORD }).then(first.sessionStore.setTokens)

    const page = await restore()
    expect(page.tokens.mustChangePassword).toBe(false)
    const stored = window.localStorage.getItem(STATE_KEY) as string
    expect(stored).not.toContain(NEW_PASSWORD)
    expect(stored).not.toContain(ADMIN.password)
    await expect(page.auth.login(ADMIN)).rejects.toMatchObject({ code: 'INVALID_CREDENTIALS' })
    await expect(page.auth.login({ ...ADMIN, password: NEW_PASSWORD })).resolves.toMatchObject({ mustChangePassword: false })
    await expect(page.auth.refresh(first.tokens.refreshToken)).rejects.toMatchObject({ status: 401 })
  })

  it('không có Web Crypto → đổi mật khẩu chỉ trong bộ nhớ, tải lại về seed', async () => {
    vi.stubGlobal('crypto', {})
    const first = await signIn(ADMIN)
    await first.auth.changePassword({ currentPassword: ADMIN.password, newPassword: NEW_PASSWORD }).then(first.sessionStore.setTokens)
    await expect(first.auth.me()).resolves.toMatchObject({ mustChangePassword: false })
    await expect(first.auth.login(ADMIN)).rejects.toMatchObject({ code: 'INVALID_CREDENTIALS' })
    expect(window.localStorage.getItem(STATE_KEY)).not.toContain(NEW_PASSWORD)

    const page = await restore()
    expect(page.tokens.mustChangePassword).toBe(true)
  })

  it('resetAuthMock() xóa trạng thái đã lưu, không đụng token live', async () => {
    const first = await signIn(MANAGER)
    window.localStorage.setItem(LIVE_KEY, 'token-that')
    first.reset()
    expect(window.localStorage.getItem(STATE_KEY)).toBeNull()
    expect(window.localStorage.getItem(LIVE_KEY)).toBe('token-that')
    const page = await loadPage()
    await expect(page.auth.refresh(first.tokens.refreshToken)).rejects.toMatchObject({ code: 'REFRESH_TOKEN_INVALID' })
  })
})