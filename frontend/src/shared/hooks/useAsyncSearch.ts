import { useEffect, useState } from 'react'
import { getErrorMessage } from '../api/errors'
import { useDebouncedValue } from './useDebouncedValue'

export interface AsyncSearchState<T> {
  results: readonly T[]
  loading: boolean
  error: string | null
}

/**
 * Tìm kiếm bất đồng bộ có debounce, bỏ kết quả của lần gọi cũ nếu lần gọi mới đã chạy (chống ghi đè muộn).
 * `enabled=false` thì không gọi service.
 */
export function useAsyncSearch<T>(
  search: (query: string) => Promise<readonly T[]>,
  query: string,
  { enabled = true, delayMs = 200 }: { enabled?: boolean; delayMs?: number } = {},
): AsyncSearchState<T> {
  const debounced = useDebouncedValue(query, delayMs)
  const [state, setState] = useState<AsyncSearchState<T>>({ results: [], loading: false, error: null })

  useEffect(() => {
    if (!enabled) return
    let cancelled = false
    setState((previous) => ({ ...previous, loading: true, error: null }))
    search(debounced).then(
      (results) => {
        if (!cancelled) setState({ results, loading: false, error: null })
      },
      (error: unknown) => {
        if (!cancelled) setState({ results: [], loading: false, error: getErrorMessage(error) })
      },
    )
    return () => {
      cancelled = true
    }
  }, [debounced, enabled, search])

  return state
}
