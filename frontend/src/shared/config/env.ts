const TRUE_VALUES = ['true', '1', 'yes', 'on']
const FALSE_VALUES = ['false', '0', 'no', 'off']

function readBoolean(value: string | undefined, fallback: boolean): boolean {
  if (value === undefined || value.trim() === '') return fallback
  return TRUE_VALUES.includes(value.trim().toLowerCase())
}

function readStrictBoolean(value: string | undefined): boolean | 'invalid' | undefined {
  if (value === undefined || value.trim() === '') return undefined
  const normalized = value.trim().toLowerCase()
  if (TRUE_VALUES.includes(normalized)) return true
  if (FALSE_VALUES.includes(normalized)) return false
  return 'invalid'
}

function normalizeApiBaseUrl(value: string | undefined): string | null {
  const trimmed = value?.trim()
  if (!trimmed) return null
  if (trimmed === '/' || trimmed.toLowerCase() === 'same-origin') return ''
  try {
    const url = new URL(trimmed)
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null
    return trimmed.replace(/\/+$/, '')
  } catch {
    return null
  }
}

export interface RawEnv {
  VITE_API_BASE_URL?: string
  VITE_USE_MOCK?: string
  VITE_ENFORCE_ROUTE_GUARD?: string
}

export interface AppEnv {
  readonly apiBaseUrl: string
  readonly useMock: boolean
  readonly enforceRouteGuard: boolean
  readonly configErrors: readonly string[]
}

export function resolveEnv(raw: RawEnv, isProduction: boolean): AppEnv {
  const errors: string[] = []
  const mockFlag = readStrictBoolean(raw.VITE_USE_MOCK)
  let useMock = false

  if (mockFlag === 'invalid') {
    errors.push(`VITE_USE_MOCK="${raw.VITE_USE_MOCK}" không hợp lệ. Chỉ nhận true hoặc false.`)
  } else if (isProduction) {
    if (mockFlag === undefined) {
      errors.push('Bản production phải khai báo VITE_USE_MOCK=false. Không tự dùng dữ liệu demo (Mock).')
    } else if (mockFlag) {
      errors.push('Bản production không được chạy với VITE_USE_MOCK=true (dữ liệu demo). Đặt VITE_USE_MOCK=false.')
    }
  } else {
    useMock = mockFlag ?? true
  }

  const liveMode = mockFlag === false || (isProduction && mockFlag === undefined)
  let apiBaseUrl = ''
  if (useMock) {
    apiBaseUrl = normalizeApiBaseUrl(raw.VITE_API_BASE_URL) ?? 'http://localhost:8080'
  } else if (liveMode) {
    const normalized = normalizeApiBaseUrl(raw.VITE_API_BASE_URL)
    if (normalized !== null) apiBaseUrl = normalized
    else errors.push('Chế độ Live cần VITE_API_BASE_URL hợp lệ, ví dụ https://api.example.com hoặc / (same-origin).')
  }

  return {
    apiBaseUrl,
    useMock,
    enforceRouteGuard: readBoolean(raw.VITE_ENFORCE_ROUTE_GUARD, true),
    configErrors: errors,
  }
}

export const env: AppEnv = resolveEnv(import.meta.env, import.meta.env.PROD)