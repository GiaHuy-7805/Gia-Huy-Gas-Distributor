import { useCallback, useEffect, useRef, useState } from 'react'
import { ApiError } from '../api/ApiError'
import { getErrorMessage } from '../api/errors'

export type AsyncState<T> =
  | { phase: 'loading' }
  | { phase: 'error'; message: string; /** Mã HTTP nếu lỗi đến từ API. */ status: number | null }
  | { phase: 'ready'; data: T; refreshing: boolean }

/**
 * Tải dữ liệu bất đồng bộ theo `key` (chuỗi mô tả đầu vào). Giữ dữ liệu cũ khi tải lại để giao diện không nhấp nháy.
 * `enabled=false` hoãn tải (ví dụ chưa có người dùng).
 */
export function useAsyncData<T>(loader: () => Promise<T>, key: string, options: { enabled?: boolean; errorMessage?: string } = {}) {
  const { enabled = true, errorMessage = 'Không tải được dữ liệu.' } = options
  const loaderRef = useRef(loader)
  useEffect(() => {
    loaderRef.current = loader
  })
  const [state, setState] = useState<AsyncState<T>>({ phase: 'loading' })
  const [token, setToken] = useState(0)

  useEffect(() => {
    if (!enabled) return
    let cancelled = false
    setState((previous) => (previous.phase === 'ready' ? { ...previous, refreshing: true } : { phase: 'loading' }))
    loaderRef.current()
      .then((data) => {
        if (!cancelled) setState({ phase: 'ready', data, refreshing: false })
      })
      .catch((error: unknown) => {
        if (!cancelled) setState({ phase: 'error', message: getErrorMessage(error, errorMessage), status: error instanceof ApiError ? error.status : null })
      })
    return () => {
      cancelled = true
    }
  }, [key, enabled, token, errorMessage])

  const reload = useCallback(() => setToken((value) => value + 1), [])
  return { state, reload }
}
