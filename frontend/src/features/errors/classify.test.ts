import { describe, expect, it } from 'vitest'
import { ApiError, CLIENT_ERROR_CODES } from '../../shared/api/ApiError'
import { classifyError } from './classify'

const api = (status: number, code: string) => new ApiError({ status, code, message: 'x' })

describe('classifyError', () => {
  it('tách 403 khỏi 404', () => {
    expect(classifyError(api(403, 'FORBIDDEN'))).toBe('forbidden')
    expect(classifyError(api(404, 'NOT_FOUND'))).toBe('not-found')
    expect(classifyError({ status: 403, statusText: 'Forbidden', data: null, internal: false })).toBe('forbidden')
  })

  it('lỗi mạng và lỗi tải chunk là mất kết nối', () => {
    expect(classifyError(api(0, CLIENT_ERROR_CODES.network))).toBe('connection')
    expect(classifyError(new TypeError('Failed to fetch dynamically imported module: /x.js'))).toBe('connection')
  })

  it('5xx và lỗi lạ là lỗi hệ thống; offline thì là mất kết nối', () => {
    expect(classifyError(api(500, 'INTERNAL_ERROR'))).toBe('server')
    expect(classifyError(new Error('boom'), true)).toBe('server')
    expect(classifyError(new Error('boom'), false)).toBe('connection')
  })
})
