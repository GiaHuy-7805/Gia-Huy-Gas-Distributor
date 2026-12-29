import { useCallback, useEffect, useState } from 'react'
import { dashboardService } from '../services/dashboardService'
import type { ManagementDashboard } from '../types'

export type DashboardState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'error'; error: unknown }
  | { status: 'ready'; data: ManagementDashboard }

export function useDashboard(enabled: boolean): { state: DashboardState; reload: () => void } {
  const [state, setState] = useState<DashboardState>(enabled ? { status: 'loading' } : { status: 'idle' })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (!enabled) return
    let active = true
    dashboardService
      .getDashboard()
      .then((data) => {
        if (active) setState({ status: 'ready', data })
      })
      .catch((error: unknown) => {
        if (active) setState({ status: 'error', error })
      })
    return () => {
      active = false
    }
  }, [enabled, attempt])

  const reload = useCallback(() => {
    setState({ status: 'loading' })
    setAttempt((previous) => previous + 1)
  }, [])

  return { state, reload }
}
