import { useCallback, useEffect, useRef, useState } from 'react'

export type AsyncStatus = 'loading' | 'success' | 'error'

export interface AsyncResource<T> {
  status: AsyncStatus
  data: T | null
  error: unknown
  reload: () => void
}

export interface AsyncResourceOptions {
  keepPreviousData?: boolean
}

export function useAsyncResource<T>(load: () => Promise<T>, options: AsyncResourceOptions = {}): AsyncResource<T> {
  const keepPreviousData = options.keepPreviousData ?? true
  const lastLoad = useRef(load)
  const [state, setState] = useState<{ status: AsyncStatus; data: T | null; error: unknown }>({
    status: 'loading',
    data: null,
    error: null,
  })
  const [tick, setTick] = useState(0)

  useEffect(() => {
    let cancelled = false
    const loadChanged = lastLoad.current !== load
    lastLoad.current = load
    setState((previous) => ({ status: 'loading', data: keepPreviousData || !loadChanged ? previous.data : null, error: null }))
    load().then(
      (data) => {
        if (!cancelled) setState({ status: 'success', data, error: null })
      },
      (error: unknown) => {
        if (!cancelled) setState((previous) => ({ status: 'error', data: previous.data, error }))
      },
    )
    return () => {
      cancelled = true
    }
  }, [load, tick, keepPreviousData])

  const reload = useCallback(() => setTick((value) => value + 1), [])

  return { ...state, reload }
}
