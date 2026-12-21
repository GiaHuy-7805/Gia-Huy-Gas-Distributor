import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const account = (roles: string[]) => ({ id: 'u-1', username: 'x', fullName: 'X', roles, permissions: ['ORDER_READ', 'MY_DELIVERY_READ'], mustChangePassword: false })
const tokenBody = (roles: string[]) => ({ accessToken: 'a', refreshToken: 'r2', tokenType: 'Bearer', expiresIn: 900, mustChangePassword: false, user: account(roles) })
const respond = (data: unknown) => new Response(JSON.stringify({ success: true, code: 'OK', message: 'm', data }))

beforeEach(() => vi.resetModules())
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); window.localStorage.clear() })

describe('chỉ ADMIN/MANAGER có tài khoản', () => {
  it('ROLES, nhãn, vai trò xem thử, tài khoản demo và người xem thử đều chỉ có 2 vai trò', async () => {
    const { ROLES, ROLE_LABELS } = await import('./types')
    const { PREVIEW_ROLES } = await import('./useEffectiveRole')
    const { PREVIEW_VIEWERS } = await import('./preview/previewViewers')
    const { DEMO_LOGINS } = await import('./mocks/authMock')
    expect(ROLES).toEqual(['ADMIN', 'MANAGER'])
    expect(Object.keys(ROLE_LABELS)).toEqual(['ADMIN', 'MANAGER'])
    expect(PREVIEW_ROLES).toEqual(['MANAGER', 'ADMIN'])
    expect(PREVIEW_VIEWERS.flatMap((viewer) => viewer.user.roles).sort()).toEqual(['ADMIN', 'MANAGER'])
    expect(DEMO_LOGINS.map((login) => login.username)).toEqual(['admin', 'ltc'])
  })

  it('mock: chỉ admin/ltc đăng nhập được; nva, tvb, hte bị từ chối', async () => {
    vi.stubEnv('VITE_USE_MOCK', 'true')
    const { authService } = await import('./services/authService')
    await expect(authService.login({ username: 'ltc', password: 'Demo@1234' })).resolves.toMatchObject({ user: { roles: ['MANAGER'] } })
    for (const username of ['nva', 'tvb', 'hte']) {
      await expect(authService.login({ username, password: 'Demo@1234' })).rejects.toMatchObject({ code: 'INVALID_CREDENTIALS' })
    }
  })

  it('isOwnDeliveryScope là helper legacy: luôn false, kể cả với phiên mang mã SHIPPER', async () => {
    const { isOwnDeliveryScope, getPrimaryRole, hasAnyRole } = await import('./permissions')
    const legacy = account(['SHIPPER'])
    expect(isOwnDeliveryScope(legacy)).toBe(false)
    expect(getPrimaryRole(legacy)).toBeNull()
    expect(hasAnyRole(legacy, ['ADMIN', 'MANAGER'])).toBe(false)
  })
})

describe('phiên/tài khoản còn vai trò cũ (live adapter)', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_USE_MOCK', 'false')
  })

  it('đăng nhập chỉ có STAFF hoặc SHIPPER → 403 ROLE_NOT_SUPPORTED', async () => {
    const { authService } = await import('./services/authService')
    for (const role of ['STAFF', 'SHIPPER']) {
      vi.stubGlobal('fetch', vi.fn().mockResolvedValue(respond(tokenBody([role]))))
      await expect(authService.login({ username: 'a', password: 'b' })).rejects.toMatchObject({ status: 403, code: 'ROLE_NOT_SUPPORTED' })
    }
  })

  it('tài khoản kiêm STAFF + MANAGER chỉ giữ MANAGER, không nâng quyền', async () => {
    const { authService } = await import('./services/authService')
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(respond(tokenBody(['STAFF', 'MANAGER']))))
    const response = await authService.login({ username: 'a', password: 'b' })
    expect(response.user.roles).toEqual(['MANAGER'])
  })

  it('/me trả người dùng chỉ còn vai trò cũ → bị từ chối', async () => {
    const { authService } = await import('./services/authService')
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(respond(account(['SHIPPER']))))
    await expect(authService.me()).rejects.toMatchObject({ code: 'ROLE_NOT_SUPPORTED' })
  })

  it('phiên cũ STAFF/SHIPPER: refresh bị từ chối, xóa token, buộc đăng nhập lại', async () => {
    const { sessionStore } = await import('./sessionStore')
    const { refreshSession } = await import('./session')
    sessionStore.setTokens({ accessToken: 'old', refreshToken: 'r1' })
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(respond(tokenBody(['SHIPPER']))))
    await expect(refreshSession()).resolves.toBeNull()
    expect(sessionStore.getRefreshToken()).toBeNull()
    expect(sessionStore.getAccessToken()).toBeNull()
  })
})
