import { env } from '../config/env'
import { ApiError, CLIENT_ERROR_CODES } from './ApiError'

export interface ServiceAdapters<T> {
  mock: T
  live: T
}

export function selectAdapter<T>(adapters: ServiceAdapters<T>): T {
  return env.useMock ? adapters.mock : adapters.live
}

export function createUnavailableAdapter<T extends object>(serviceName: string, reason: string): T {
  return new Proxy({} as T, {
    get(_target, property) {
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
