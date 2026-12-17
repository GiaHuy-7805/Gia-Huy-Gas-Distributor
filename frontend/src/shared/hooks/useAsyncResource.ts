import { useCallback, useEffect, useRef, useState } from 'react'

export type AsyncStatus = 'loading' | 'success' | 'error'

export interface AsyncResource<T> {
  status: AsyncStatus
  /** Giữ dữ liệu cũ trong lúc tải lại để bảng không bị nháy trống. */
  data: T | null
  error: unknown
  reload: () => void
}

/**
 * Tải dữ liệu qua service. `load` phải ổn định (bọc bằng useCallback theo các tham số);
 * khi `load` đổi hoặc gọi `reload()` thì tải lại. Kết quả của lần tải cũ bị bỏ qua nếu đã có lần mới.
 */
export interface AsyncResourceOptions {
  /**
   * Mặc định `true`: khi `load` đổi (ví dụ đổi bộ lọc) vẫn giữ dữ liệu cũ trong lúc tải. Đặt `false` cho dữ liệu
   * theo từng đối tượng/phạm vi (chi tiết một khoản, theo người dùng) để không hiện nhầm dữ liệu của đối tượng khác.
   * `reload()` luôn giữ dữ liệu cũ trong lúc tải lại.
   */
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
