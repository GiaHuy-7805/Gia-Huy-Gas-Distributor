import { isRouteErrorResponse } from 'react-router-dom'
import { ApiError, CLIENT_ERROR_CODES } from '../../shared/api/ApiError'

export type ErrorKind = 'forbidden' | 'not-found' | 'connection' | 'server'

const CHUNK_LOAD_PATTERNS = [
  'failed to fetch dynamically imported module',
  'error loading dynamically imported module',
  'importing a module script failed',
]

export function classifyError(error: unknown, online: boolean = typeof navigator === 'undefined' ? true : navigator.onLine): ErrorKind {
  if (isRouteErrorResponse(error)) {
    if (error.status === 403) return 'forbidden'
    if (error.status === 404) return 'not-found'
    return 'server'
  }
  if (error instanceof ApiError) {
    if (error.status === 0 || error.code === CLIENT_ERROR_CODES.network) return 'connection'
    if (error.status === 403) return 'forbidden'
    if (error.status === 404) return 'not-found'
    return 'server'
  }
  if (error instanceof Error) {
    const message = error.message.toLowerCase()
    if (CHUNK_LOAD_PATTERNS.some((pattern) => message.includes(pattern))) return 'connection'
  }
  return online ? 'server' : 'connection'
}
