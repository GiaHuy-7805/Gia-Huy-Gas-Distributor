import { useCallback, useEffect, useState } from 'react'
import { dashboardService } from '../services/dashboardService'
import type { DashboardData, DashboardView } from '../types'

export type DashboardState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'error'; error: unknown }
  | { status: 'ready'; data: DashboardData }

/** Tải số liệu dashboard cho `view` (null: người dùng không có dashboard nào). `reload` thử lại sau lỗi. */
export function useDashboard(view: DashboardView | null): { state: DashboardState; reload: () => void } {
  const [state, setState] = useState<DashboardState>(view ? { status: 'loading' } : { status: 'idle' })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (!view) return
    let active = true
    dashboardService
      .getDashboard({ view })
      .then((data) => {
        if (active) setState({ status: 'ready', data })
      })
      .catch((error: unknown) => {
        if (active) setState({ status: 'error', error })
      })
    return () => {
      active = false
    }
  }, [view, attempt])

  const reload = useCallback(() => {
    setState({ status: 'loading' })
    setAttempt((previous) => previous + 1)
  }, [])

  return { state, reload }
}
