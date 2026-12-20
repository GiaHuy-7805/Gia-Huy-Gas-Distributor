import { afterEach, describe, expect, it, vi } from 'vitest'

afterEach(() => {
  vi.doUnmock('../../shared/config/env')
  vi.resetModules()
})

/** Ở chế độ Live (VITE_USE_MOCK=false) backend chưa có API: mọi lời gọi báo NOT_IMPLEMENTED, không trả dữ liệu mock. */
describe('tách mock / live cho Khách hàng, Công nợ, Thông báo', () => {
  it('chế độ Live: các service báo NOT_IMPLEMENTED và không đọc kho đơn mock', async () => {
    vi.resetModules()
    vi.doMock('../../shared/config/env', async (importOriginal) => {
      const original = await importOriginal<typeof import('../../shared/config/env')>()
      return { ...original, env: { ...original.env, useMock: false } }
    })
    const { debtService } = await import('./services/debtService')
    const { customerService } = await import('../customers/services/customerService')
    const { notificationService } = await import('../notifications/services/notificationService')
    const { getOrderStore } = await import('../orders/mocks/orderStore')
    const before = JSON.stringify(getOrderStore().orders)

    const query = { q: '', group: 'ALL' as const, status: 'ALL' as const, dueFrom: null, dueTo: null, page: 1, pageSize: 10 }
    await expect(debtService.list(query)).rejects.toMatchObject({ code: 'NOT_IMPLEMENTED' })
    await expect(debtService.recordPayment('x', { amount: 1, methodCode: 'TIEN_MAT', paidAt: '2026-01-01', note: '', idempotencyKey: 'k' })).rejects.toMatchObject({ code: 'NOT_IMPLEMENTED' })
    await expect(customerService.list({ q: '', group: 'ALL', status: 'ALL', hasDebt: false, overdue: false, borrowingShell: false, page: 1, pageSize: 10 })).rejects.toMatchObject({ code: 'NOT_IMPLEMENTED' })
    await expect(notificationService.list()).rejects.toMatchObject({ code: 'NOT_IMPLEMENTED' })
    expect(JSON.stringify(getOrderStore().orders)).toBe(before)
  })
})
