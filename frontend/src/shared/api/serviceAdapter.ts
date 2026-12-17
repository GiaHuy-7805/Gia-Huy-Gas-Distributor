import { env } from '../config/env'
import { ApiError, CLIENT_ERROR_CODES } from './ApiError'

export interface ServiceAdapters<T> {
  /** Dùng khi `VITE_USE_MOCK=true`. Dữ liệu mock phải được đánh dấu là demo. */
  mock: T
  /** Dùng khi `VITE_USE_MOCK=false`. */
  live: T
}

/** Chọn adapter theo `VITE_USE_MOCK`. UI chỉ gọi interface của service, không biết đang mock hay thật. */
export function selectAdapter<T>(adapters: ServiceAdapters<T>): T {
  return env.useMock ? adapters.mock : adapters.live
}

/**
 * Adapter cho phần chưa có (API chưa tồn tại hoặc chưa tích hợp): mọi lời gọi bị từ chối
 * bằng ApiError `NOT_IMPLEMENTED`, tuyệt đối không trả dữ liệu giả như thể thành công.
 */
export function createUnavailableAdapter<T extends object>(serviceName: string, reason: string): T {
  return new Proxy({} as T, {
    get(_target, property) {
      // Không bị coi là thenable khi `await` hoặc truyền qua Promise.
      if (typeof property !== 'string' || property === 'then') return undefined
      return () =>
        Promise.reject(
          new ApiError({
            status: 501,
            code: CLIENT_ERROR_CODES.notImplemented,
            message: `${serviceName}.${property}: ${reason}`,
          }),
        )
    },
  })
}
