import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from './ApiError'
import { apiRequest, setAccessTokenProvider, setAuthEventHandlers } from './httpClient'

const envelope = (body: object, status = 200) =>
  new Response(JSON.stringify({ success: status < 400, code: status < 400 ? 'OK' : 'ERR', message: 'm', data: null, ...body }), { status })

let fetchMock: ReturnType<typeof vi.fn>
let token = 'old'

beforeEach(() => {
  token = 'old'
  fetchMock = vi.fn()
  vi.stubGlobal('fetch', fetchMock)
  setAccessTokenProvider(() => token)
})

afterEach(() => {
  vi.unstubAllGlobals()
  setAuthEventHandlers(null)
})

const authHeader = (call: number) => (fetchMock.mock.calls[call][1] as RequestInit).headers as Record<string, string>

describe('apiRequest', () => {
  it('gắn Bearer và trả data của envelope', async () => {
    fetchMock.mockResolvedValueOnce(envelope({ data: { ok: 1 } }))
    await expect(apiRequest('/api/x')).resolves.toEqual({ ok: 1 })
    expect(authHeader(0).Authorization).toBe('Bearer old')
  })

  it('401 UNAUTHENTICATED: làm mới đúng một lần rồi gọi lại bằng token mới', async () => {
    const refresh = vi.fn().mockResolvedValue('new')
    setAuthEventHandlers({ refresh, onSessionExpired: vi.fn(), onPasswordChangeRequired: vi.fn() })
    fetchMock
      .mockResolvedValueOnce(envelope({ code: 'UNAUTHENTICATED' }, 401))
      .mockResolvedValueOnce(envelope({ data: 'done' }))
    await expect(apiRequest('/api/x')).resolves.toBe('done')
    expect(refresh).toHaveBeenCalledTimes(1)
    expect(authHeader(1).Authorization).toBe('Bearer new')
  })

  it('làm mới thất bại (phiên mất): báo hết phiên và ném lỗi gốc', async () => {
    const onSessionExpired = vi.fn()
    setAuthEventHandlers({ refresh: async () => null, onSessionExpired, onPasswordChangeRequired: vi.fn() })
    fetchMock.mockResolvedValueOnce(envelope({ code: 'UNAUTHENTICATED' }, 401))
    await expect(apiRequest('/api/x')).rejects.toMatchObject({ status: 401, code: 'UNAUTHENTICATED' })
    expect(onSessionExpired).toHaveBeenCalledTimes(1)
  })

  it('làm mới lỗi tạm thời (mất mạng): giữ phiên, không đăng xuất', async () => {
    const onSessionExpired = vi.fn()
    setAuthEventHandlers({ refresh: async () => { throw new Error('offline') }, onSessionExpired, onPasswordChangeRequired: vi.fn() })
    fetchMock.mockResolvedValueOnce(envelope({ code: 'UNAUTHENTICATED' }, 401))
    await expect(apiRequest('/api/x')).rejects.toBeInstanceOf(ApiError)
    expect(onSessionExpired).not.toHaveBeenCalled()
  })

  it('không tự làm mới với request công khai (auth: false)', async () => {
    const refresh = vi.fn()
    setAuthEventHandlers({ refresh, onSessionExpired: vi.fn(), onPasswordChangeRequired: vi.fn() })
    fetchMock.mockResolvedValueOnce(envelope({ code: 'UNAUTHENTICATED' }, 401))
    await expect(apiRequest('/api/auth/login', { method: 'POST', body: {}, auth: false })).rejects.toBeInstanceOf(ApiError)
    expect(refresh).not.toHaveBeenCalled()
    expect(authHeader(0).Authorization).toBeUndefined()
  })

  it('403 PASSWORD_CHANGE_REQUIRED: báo AuthProvider chuyển sang đổi mật khẩu', async () => {
    const onPasswordChangeRequired = vi.fn()
    setAuthEventHandlers({ refresh: async () => null, onSessionExpired: vi.fn(), onPasswordChangeRequired })
    fetchMock.mockResolvedValueOnce(envelope({ code: 'PASSWORD_CHANGE_REQUIRED' }, 403))
    await expect(apiRequest('/api/x')).rejects.toMatchObject({ status: 403 })
    expect(onPasswordChangeRequired).toHaveBeenCalledTimes(1)
  })

  it('mất mạng thành ApiError NETWORK_ERROR', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'))
    await expect(apiRequest('/api/x')).rejects.toMatchObject({ status: 0, code: 'NETWORK_ERROR' })
  })
})
