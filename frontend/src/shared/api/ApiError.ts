import type { FieldErrors } from './types'

/** Mã lỗi do frontend tự sinh (không phải mã của backend). */
export const CLIENT_ERROR_CODES = {
  network: 'NETWORK_ERROR',
  invalidResponse: 'INVALID_RESPONSE',
  notImplemented: 'NOT_IMPLEMENTED',
} as const

/** Mã lỗi chung do backend trả về (trường `code` của phản hồi lỗi). */
export const API_ERROR_CODES = {
  unauthenticated: 'UNAUTHENTICATED',
  forbidden: 'FORBIDDEN',
  validation: 'VALIDATION_ERROR',
  notFound: 'NOT_FOUND',
} as const

export interface ApiErrorInit {
  status: number
  code: string
  message: string
  fieldErrors?: FieldErrors
}

export class ApiError extends Error {
  readonly status: number
  readonly code: string
  readonly fieldErrors: FieldErrors

  constructor(init: ApiErrorInit) {
    super(init.message)
    this.name = 'ApiError'
    this.status = init.status
    this.code = init.code
    this.fieldErrors = init.fieldErrors ?? {}
  }
}