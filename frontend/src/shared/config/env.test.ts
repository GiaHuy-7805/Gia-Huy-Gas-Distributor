import { describe, expect, it } from 'vitest'
import { resolveEnv } from './env'

describe('resolveEnv: Mock/Live', () => {
  it('dev không khai báo gì: dùng Mock, không lỗi', () => {
    const env = resolveEnv({}, false)
    expect(env.useMock).toBe(true)
    expect(env.configErrors).toEqual([])
    expect(env.apiBaseUrl).toBe('http://localhost:8080')
  })

  it('dev khai báo VITE_USE_MOCK=true: Mock', () => {
    expect(resolveEnv({ VITE_USE_MOCK: 'true' }, false).useMock).toBe(true)
  })

  it('production thiếu VITE_USE_MOCK: lỗi và không dùng Mock', () => {
    const env = resolveEnv({ VITE_API_BASE_URL: 'https://api.example.com' }, true)
    expect(env.useMock).toBe(false)
    expect(env.configErrors.join(' ')).toMatch(/VITE_USE_MOCK=false/)
  })

  it('production với VITE_USE_MOCK=true: lỗi', () => {
    const env = resolveEnv({ VITE_USE_MOCK: 'true', VITE_API_BASE_URL: 'https://api.example.com' }, true)
    expect(env.useMock).toBe(false)
    expect(env.configErrors).toHaveLength(1)
  })

  it('production Live hợp lệ: không lỗi, bỏ dấu / cuối', () => {
    const env = resolveEnv({ VITE_USE_MOCK: 'false', VITE_API_BASE_URL: 'https://api.example.com//' }, true)
    expect(env.useMock).toBe(false)
    expect(env.apiBaseUrl).toBe('https://api.example.com')
    expect(env.configErrors).toEqual([])
  })

  it('production Live same-origin (/): hợp lệ, dùng đường dẫn tương đối qua Nginx proxy', () => {
    const env = resolveEnv({ VITE_USE_MOCK: 'false', VITE_API_BASE_URL: '/' }, true)
    expect(env.useMock).toBe(false)
    expect(env.apiBaseUrl).toBe('')
    expect(env.configErrors).toEqual([])
  })

  it('Live thiếu hoặc sai VITE_API_BASE_URL: lỗi, không quay về Mock', () => {
    for (const url of [undefined, '', '   ', 'api.example.com', 'ftp://x.y', 'not a url']) {
      const env = resolveEnv({ VITE_USE_MOCK: 'false', VITE_API_BASE_URL: url }, false)
      expect(env.useMock).toBe(false)
      expect(env.apiBaseUrl).toBe('')
      expect(env.configErrors.join(' ')).toMatch(/VITE_API_BASE_URL/)
    }
  })

  it('production thiếu cả hai: báo đủ hai lỗi', () => {
    expect(resolveEnv({}, true).configErrors).toHaveLength(2)
  })

  it('giá trị VITE_USE_MOCK lạ: lỗi thay vì đoán', () => {
    const env = resolveEnv({ VITE_USE_MOCK: 'maybe' }, false)
    expect(env.useMock).toBe(false)
    expect(env.configErrors.join(' ')).toMatch(/không hợp lệ/)
  })

  it('route guard mặc định bật', () => {
    expect(resolveEnv({}, false).enforceRouteGuard).toBe(true)
    expect(resolveEnv({ VITE_ENFORCE_ROUTE_GUARD: 'false' }, false).enforceRouteGuard).toBe(false)
  })
})