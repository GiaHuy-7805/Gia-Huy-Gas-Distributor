import { useCallback, useEffect, useRef, useState } from 'react'
import { ApiError } from '../api/ApiError'
import { getErrorMessage } from '../api/errors'

export type LoadState<T> =
  | { status: 'loading' }
  | { status: 'error'; error: unknown; message: string; code: string | null }
  | { status: 'success'; data: T }

/**
 * Tải dữ liệu và trả trạng thái dạng union `state`. Tải lại khi `key` đổi hoặc gọi `reload()`;
 * `load` được đọc qua ref nên có thể truyền hàm inline. Khác `useAsyncResource` (trả trường phẳng, theo `load`).
 */
export function useLoadState<T>(
  load: (signal: AbortSignal) => Promise<T>,
  { key = '', errorMessage }: { key?: string; errorMessage?: string } = {},
) {
  const loadRef = useRef(load)
  useEffect(() => {
    loadRef.current = load
  })
  const [state, setState] = useState<LoadState<T>>({ status: 'loading' })
  const [tick, setTick] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    setState({ status: 'loading' })
    loadRef.current(controller.signal).then(
      (data) => {
        if (!controller.signal.aborted) setState({ status: 'success', data })
      },
      (error: unknown) => {
        if (controller.signal.aborted) return
        setState({ status: 'error', error, message: getErrorMessage(error, errorMessage), code: error instanceof ApiError ? error.code : null })
      },
    )
    return () => controller.abort()
  }, [key, tick, errorMessage])

  const reload = useCallback(() => setTick((value) => value + 1), [])
  const setData = useCallback((data: T) => setState({ status: 'success', data }), [])
  return { state, reload, setData }
}
