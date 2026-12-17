import { useCallback, useEffect, useState } from 'react'
import { staffService } from '../services/staffService'
import type { StaffListQuery, StaffListResult } from '../types'

type ListStatus = 'idle' | 'loading' | 'refreshing' | 'ready' | 'error'

interface ListState {
  status: ListStatus
  data: StaffListResult | null
  error: unknown
}

interface Options {
  enabled: boolean
  /** Đổi giá trị này để buộc tải lại (ví dụ đổi người xem thử). */
  scope: string
}

/** Tải danh sách nhân viên; giữ dữ liệu cũ trong lúc tải lại để bảng không nhấp nháy. */
export function useStaffList(query: StaffListQuery, { enabled, scope }: Options) {
  const [state, setState] = useState<ListState>({ status: 'idle', data: null, error: null })
  const [reloadToken, setReloadToken] = useState(0)
  const queryKey = JSON.stringify(query)

  useEffect(() => {
    if (!enabled) return
    const controller = new AbortController()
    const activeQuery = JSON.parse(queryKey) as StaffListQuery
    setState((previous) => ({ status: previous.data ? 'refreshing' : 'loading', data: previous.data, error: null }))
    staffService
      .list(activeQuery, controller.signal)
      .then((data) => setState({ status: 'ready', data, error: null }))
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === 'AbortError') return
        setState((previous) => ({ status: 'error', data: previous.data, error }))
      })
    return () => controller.abort()
  }, [queryKey, enabled, scope, reloadToken])

  const reload = useCallback(() => setReloadToken((token) => token + 1), [])

  return { ...state, reload }
}
