// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

beforeAll(() => { globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} } })
afterEach(() => { cleanup(); vi.resetModules(); vi.unstubAllEnvs() })

const user = (role: string) => ({ id: '1', username: 'u', fullName: 'U', roles: [role], permissions: [], mustChangePassword: false })

describe('route matrix + guard', () => {
  it('prints matrix and checks guard blocks each role', async () => {
    vi.stubEnv('VITE_ENFORCE_ROUTE_GUARD', 'true')
    const { MODULE_ROUTES, canAccessRoute } = await import('../src/app/routes')
    const rows = MODULE_ROUTES.map((r) => `${r.path.padEnd(14)} ${['ADMIN','MANAGER'].map((role) => (canAccessRoute(user(role) as never, r) ? '✓' : '–')).join(' ')}  ${r.screenCode}`)
    console.log('\n' + rows.join('\n'))
    expect(canAccessRoute(null, MODULE_ROUTES[0])).toBe(false)
    const settings = MODULE_ROUTES.find((r) => r.path === '/settings')!
    expect(canAccessRoute(user('MANAGER') as never, settings)).toBe(false)
    expect(canAccessRoute(user('ADMIN') as never, settings)).toBe(true)
  })

  it('chỉ còn 2 vai trò; STAFF/SHIPPER (phiên cũ) không vào được route nào; không có route Giao hàng/Khách hàng hôm nay', async () => {
    vi.stubEnv('VITE_ENFORCE_ROUTE_GUARD', 'true')
    const { MODULE_ROUTES, canAccessRoute } = await import('../src/app/routes')
    const { ROLES } = await import('../src/features/auth/types')
    expect(ROLES).toEqual(['ADMIN', 'MANAGER'])
    for (const legacy of ['STAFF', 'SHIPPER']) {
      expect(MODULE_ROUTES.some((route) => canAccessRoute({ ...user(legacy), permissions: ['ORDER_READ', 'INVOICE_READ', 'MY_DELIVERY_READ'] } as never, route))).toBe(false)
    }
    for (const route of MODULE_ROUTES) expect(route.roles.every((role) => ROLES.includes(role))).toBe(true)
    const paths = MODULE_ROUTES.map((route) => route.path)
    expect(paths.some((path) => path.startsWith('/deliveries') || path.startsWith('/customers/today'))).toBe(false)
  })

  it('guard ON: non-admin sees 403 on /settings; admin sees page', async () => {
    vi.stubEnv('VITE_ENFORCE_ROUTE_GUARD', 'true')
    const { RequireAccess } = await import('../src/features/auth/components/RequireAccess')
    const { AuthContext } = await import('../src/features/auth/authContext')
    const { MemoryRouter } = await import('react-router-dom')
    const mk = (role: string) => (
      <MemoryRouter><AuthContext.Provider value={{ status: 'authenticated', user: user(role) as never, establishSession() {}, clearSession() {} }}>
        <RequireAccess roles={['ADMIN']}><p>SETTINGS OK</p></RequireAccess></AuthContext.Provider></MemoryRouter>)
    render(mk('MANAGER')); expect(screen.getByText('Bạn không có quyền truy cập')).toBeTruthy(); cleanup()
    render(mk('ADMIN')); expect(screen.getByText('SETTINGS OK')).toBeTruthy()
  })

  it('guard ON + unauthenticated => redirected to /login; mustChangePassword => /change-password', async () => {
    vi.stubEnv('VITE_ENFORCE_ROUTE_GUARD', 'true')
    const { RequireAuth } = await import('../src/features/auth/components/RequireAuth')
    const { AuthContext } = await import('../src/features/auth/authContext')
    const { MemoryRouter, Routes, Route } = await import('react-router-dom')
    const tree = (ctx: object) => (
      <MemoryRouter initialEntries={['/settings']}><AuthContext.Provider value={ctx as never}><Routes>
        <Route path="/login" element={<p>LOGIN</p>} /><Route path="/change-password" element={<p>CHANGEPW</p>} />
        <Route element={<RequireAuth />}><Route path="/settings" element={<p>PAGE</p>} /></Route></Routes></AuthContext.Provider></MemoryRouter>)
    render(tree({ status: 'unauthenticated', user: null })); expect(screen.getByText('LOGIN')).toBeTruthy(); cleanup()
    render(tree({ status: 'authenticated', user: { ...user('ADMIN'), mustChangePassword: true } })); expect(screen.getByText('CHANGEPW')).toBeTruthy()
  })

  it('VITE_USE_MOCK=false: settings load gọi /api/v1/settings/store-profile và không hiển thị dữ liệu demo', async () => {
    vi.stubEnv('VITE_USE_MOCK', 'false')
    vi.stubEnv('VITE_API_BASE_URL', 'https://api.example.com')
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({
        success: true,
        data: { name: 'Gas Gia Huy Live', address: '18/1 Cầu Bè', phone: '02583891018', taxCode: '', invoiceFooter: '', paperSize: 'A5' },
        message: 'OK',
        timestamp: '2026-12-25T00:00:00Z',
      })),
    )
    vi.stubGlobal('fetch', fetchMock)
    const { createMemoryRouter, RouterProvider } = await import('react-router-dom')
    const { SettingsPage } = await import('../src/features/settings/pages/SettingsPage')
    render(<RouterProvider router={createMemoryRouter([{ path: '/settings', element: <SettingsPage /> }], { initialEntries: ['/settings'] })} />)
    expect(((await screen.findByLabelText(/Tên cửa hàng/, undefined, { timeout: 3000 })) as HTMLInputElement).value).toBe('Gas Gia Huy Live')
    expect(fetchMock.mock.calls[0][0]).toContain('/api/v1/settings/store-profile')
    expect(screen.queryByText('Đang xem dữ liệu demo')).toBeNull()
    vi.unstubAllGlobals()
  })

  it('auth service: mock trả token, live gọi /api/v1/auth/login', async () => {
    vi.resetModules(); vi.stubEnv('VITE_USE_MOCK', 'true')
    const mock = (await import('../src/features/auth/services/authService')).authService
    await expect(mock.login({ username: 'ltc', password: 'Demo@1234' })).resolves.toHaveProperty('accessToken')

    vi.resetModules(); vi.stubEnv('VITE_USE_MOCK', 'false')
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ success: true, data: { accessToken: 'a', user: user('MANAGER') }, message: 'OK', timestamp: '2026-12-25T00:00:00Z' })),
    )
    vi.stubGlobal('fetch', fetchMock)
    const live = (await import('../src/features/auth/services/authService')).authService
    await expect(live.login({ username: 'a', password: 'b' })).resolves.toMatchObject({ accessToken: 'a' })
    expect(fetchMock.mock.calls[0][0]).toContain('/api/v1/auth/login')
    vi.unstubAllGlobals()
  })
})
