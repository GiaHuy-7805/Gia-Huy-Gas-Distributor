/**
 * Điểm đọc biến môi trường duy nhất của frontend.
 * Không đặt secret vào VITE_*: mọi giá trị này đều lộ ra trình duyệt.
 *
 * Mock/Live:
 * - Dev/test (`npm run dev`, `npm test`): không khai báo `VITE_USE_MOCK` thì dùng Mock (dữ liệu demo).
 * - Production (`npm run build`): BẮT BUỘC `VITE_USE_MOCK=false`. Thiếu hoặc `true` thì `configErrors` có lỗi
 *   và `AppProviders` hiện màn hình lỗi cấu hình thay cho ứng dụng, không bao giờ hiện dữ liệu demo.
 * - Live (`VITE_USE_MOCK=false`): BẮT BUỘC `VITE_API_BASE_URL` hợp lệ (http/https); không có thì báo lỗi, không quay về Mock.
 */

const TRUE_VALUES = ['true', '1', 'yes', 'on']
const FALSE_VALUES = ['false', '0', 'no', 'off']

/** Đọc cờ bật/tắt; giá trị rỗng/thiếu → `fallback`; giá trị lạ → `fallback` (dùng cho cờ không nguy hiểm). */
function readBoolean(value: string | undefined, fallback: boolean): boolean {
  if (value === undefined || value.trim() === '') return fallback
  return TRUE_VALUES.includes(value.trim().toLowerCase())
}

/** Đọc cờ nghiêm ngặt: `undefined` nghĩa là chưa khai báo; `'invalid'` nghĩa là giá trị không hiểu được. */
function readStrictBoolean(value: string | undefined): boolean | 'invalid' | undefined {
  if (value === undefined || value.trim() === '') return undefined
  const normalized = value.trim().toLowerCase()
  if (TRUE_VALUES.includes(normalized)) return true
  if (FALSE_VALUES.includes(normalized)) return false
  return 'invalid'
}

/** Trả về URL gốc đã bỏ dấu `/` cuối, `''` nếu dùng cùng origin (`/` hoặc `same-origin`), hoặc `null` nếu không hợp lệ. */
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
  /** Gốc URL backend (đã bỏ `/` cuối). Rỗng khi chạy Mock hoặc khi cấu hình sai. */
  readonly apiBaseUrl: string
  /** `true`: dùng mock adapter (dữ liệu demo). Luôn `false` khi cấu hình sai, để không hiện dữ liệu demo. */
  readonly useMock: boolean
  readonly enforceRouteGuard: boolean
  /** Lỗi cấu hình (tiếng Việt). Có phần tử nào thì ứng dụng không được khởi chạy. */
  readonly configErrors: readonly string[]
}

/** Tách riêng để kiểm thử: `isProduction` là `import.meta.env.PROD`. */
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
    // Dev/test: chưa khai báo thì dùng Mock cho tiện demo cục bộ.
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