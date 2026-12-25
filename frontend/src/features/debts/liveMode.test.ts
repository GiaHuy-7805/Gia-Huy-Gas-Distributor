import { afterEach, describe, expect, it, vi } from 'vitest'

afterEach(() => {
  vi.doUnmock('../../shared/config/env')
  vi.unstubAllGlobals()
  vi.resetModules()
})

/** Ở chế độ Live (VITE_USE_MOCK=false): gọi đúng REST API /api/v1/*, không đọc hay sửa kho đơn mock. */
describe('tách mock / live cho Khách hàng, Công nợ, Thông báo', () => {
  it('chế độ Live: gọi đúng endpoint /api/v1/* và không đụng kho đơn mock', async () => {
    vi.resetModules()
    vi.doMock('../../shared/config/env', async (importOriginal) => {
      const original = await importOriginal<typeof import('../../shared/config/env')>()
      return { ...original, env: { ...original.env, useMock: false, apiBaseUrl: 'https://api.example.com' } }
    })
    const fetchMock = vi.fn().mockImplementation((url: string) => {
      if (url.includes('/api/v1/notifications')) {
        return Promise.resolve(new Response(JSON.stringify({ success: true, data: [], message: 'OK', timestamp: '2026-12-25T00:00:00Z' })))
      }
      return Promise.resolve(new Response(JSON.stringify({
        success: true,
        data: { items: [], total: 0, page: 1, pageSize: 10 },
        message: 'OK',
        timestamp: '2026-12-25T00:00:00Z',
      })))
    })
    vi.stubGlobal('fetch', fetchMock)

    const { debtService } = await import('./services/debtService')
    const { customerService } = await import('../customers/services/customerService')
    const { notificationService } = await import('../notifications/services/notificationService')
    const { getOrderStore } = await import('../orders/mocks/orderStore')
    const before = JSON.stringify(getOrderStore().orders)

    await expect(debtService.list({ q: '', group: 'ALL', status: 'ALL', dueFrom: null, dueTo: null, page: 1, pageSize: 10 })).resolves.toMatchObject({ items: [], total: 0 })
    await expect(customerService.list({ q: '', group: 'ALL', status: 'ALL', hasDebt: false, overdue: false, borrowingShell: false, page: 1, pageSize: 10 })).resolves.toMatchObject({ items: [], total: 0 })
    await expect(notificationService.list()).resolves.toEqual([])

    const urls = fetchMock.mock.calls.map((c) => String(c[0]))
    expect(urls.some((u) => u.includes('/api/v1/debts'))).toBe(true)
    expect(urls.some((u) => u.includes('/api/v1/customers'))).toBe(true)
    expect(urls.some((u) => u.includes('/api/v1/notifications'))).toBe(true)
    expect(JSON.stringify(getOrderStore().orders)).toBe(before)
  })
})
