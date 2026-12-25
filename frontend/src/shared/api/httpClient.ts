import { env } from '../config/env'
import { API_ERROR_CODES, ApiError, CLIENT_ERROR_CODES } from './ApiError'
import type { ApiEnvelope, ApiErrorEnvelope, ApiSuccessEnvelope, FieldErrors } from './types'

type AccessTokenProvider = () => string | null

let accessTokenProvider: AccessTokenProvider = () => null

/** AuthProvider (bước B1) đăng ký nơi lấy access token; B0 chưa có token nào. */
export function setAccessTokenProvider(provider: AccessTokenProvider): void {
  accessTokenProvider = provider
}

export interface AuthEventHandlers {
  /** Làm mới phiên; trả access token mới, hoặc `null` nếu phiên đã mất hẳn. Ném lỗi nếu chỉ lỗi tạm thời. */
  refresh: () => Promise<string | null>
  onSessionExpired: () => void
  onPasswordChangeRequired: () => void
}

let authHandlers: AuthEventHandlers | null = null

export function setAuthEventHandlers(handlers: AuthEventHandlers | null): void {
  authHandlers = handlers
}

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  body?: unknown
  query?: Record<string, string | number | boolean | undefined>
  signal?: AbortSignal
  /** Mặc định `true`: tự gắn `Authorization: Bearer` nếu có token. */
  auth?: boolean
  /** Mặc định `true`: gặp 401 UNAUTHENTICATED thì làm mới phiên rồi gọi lại đúng một lần. */
  retryOnUnauthenticated?: boolean
}

function buildUrl(path: string, query?: RequestOptions['query']): string {
  const url = `${env.apiBaseUrl}${path.startsWith('/') ? path : `/${path}`}`
  if (!query) return url
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined) params.set(key, String(value))
  }
  const queryString = params.toString()
  return queryString ? `${url}?${queryString}` : url
}

function isSuccessEnvelope(payload: unknown): payload is ApiSuccessEnvelope<unknown> {
  if (typeof payload !== 'object' || payload === null) return false
  const candidate = payload as Record<string, unknown>
  return candidate.success === true && typeof candidate.message === 'string' && 'data' in candidate
}

function isErrorEnvelope(payload: unknown): payload is ApiErrorEnvelope {
  if (typeof payload !== 'object' || payload === null) return false
  const candidate = payload as Record<string, unknown>
  if (candidate.success !== false || typeof candidate.error !== 'object' || candidate.error === null) return false
  const error = candidate.error as Record<string, unknown>
  return typeof error.code === 'string' && typeof error.message === 'string'
}

function isEnvelope(payload: unknown): payload is ApiEnvelope<unknown> {
  return isSuccessEnvelope(payload) || isErrorEnvelope(payload)
}

function toFieldErrors(details: unknown): FieldErrors | undefined {
  if (!Array.isArray(details)) return undefined
  const result: FieldErrors = {}
  for (const item of details) {
    if (typeof item !== 'object' || item === null) continue
    const { field, message } = item as Record<string, unknown>
    if (typeof field === 'string' && field.trim() !== '' && typeof message === 'string' && !(field in result)) {
      result[field] = message
    }
  }
  return Object.keys(result).length > 0 ? result : undefined
}

/** Gọi backend thật và trả về `data` của envelope; mọi lỗi được chuẩn hóa thành `ApiError`. */
export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  try {
    return await send<T>(path, options)
  } catch (error) {
    if (!(error instanceof ApiError) || options.auth === false || !authHandlers) throw error
    const handlers = authHandlers

    if (error.status === 403 && error.code === 'PASSWORD_CHANGE_REQUIRED') handlers.onPasswordChangeRequired()

    const expired = error.status === 401 && error.code === API_ERROR_CODES.unauthenticated
    if (!expired || options.retryOnUnauthenticated === false) throw error

    let token: string | null
    try {
      token = await handlers.refresh()
    } catch {
      throw error
    }
    if (!token) {
      handlers.onSessionExpired()
      throw error
    }
    return send<T>(path, options, token)
  }
}

async function send<T>(path: string, options: RequestOptions, freshToken?: string): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' }
  if (options.body !== undefined) headers['Content-Type'] = 'application/json'
  if (options.auth !== false) {
    const token = freshToken ?? accessTokenProvider()
    if (token) headers.Authorization = `Bearer ${token}`
  }

  let response: Response
  try {
    response = await fetch(buildUrl(path, options.query), {
      method: options.method ?? 'GET',
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      signal: options.signal,
    })
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error
    throw new ApiError({
      status: 0,
      code: CLIENT_ERROR_CODES.network,
      message: 'Không kết nối được máy chủ.',
    })
  }

  const text = await response.text()
  let payload: unknown = null
  try {
    payload = text ? JSON.parse(text) : null
  } catch {
    payload = null
  }

  if (!isEnvelope(payload)) {
    throw new ApiError({
      status: response.status,
      code: CLIENT_ERROR_CODES.invalidResponse,
      message: 'Máy chủ trả về dữ liệu không đúng định dạng.',
    })
  }

  if (!payload.success) {
    throw new ApiError({
      status: response.status,
      code: payload.error.code,
      message: payload.error.message,
      fieldErrors: toFieldErrors(payload.error.details),
    })
  }

  if (!response.ok) {
    throw new ApiError({
      status: response.status,
      code: CLIENT_ERROR_CODES.invalidResponse,
      message: 'Máy chủ trả về dữ liệu không đúng định dạng.',
    })
  }

  return payload.data as T
}
