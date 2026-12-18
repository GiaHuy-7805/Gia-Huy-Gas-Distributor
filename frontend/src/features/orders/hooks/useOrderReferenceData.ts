import { useCallback, useEffect, useState } from 'react'
import { getErrorMessage } from '../../../shared/api/errors'
import { orderService } from '../services/orderService'
import type { OrderConfig } from '../types'

export type ReferenceDataState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; config: OrderConfig }

/** Tải cấu hình giá vỏ (8 ô) khi mở màn Tạo đơn. Người giao không cần ở đây: gán ở Danh sách đơn. */
export function useOrderReferenceData(): { state: ReferenceDataState; reload: () => void } {
  const [state, setState] = useState<ReferenceDataState>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let cancelled = false
    orderService.getOrderConfig().then(
      (config) => {
        if (!cancelled) setState({ status: 'ready', config })
      },
      (error: unknown) => {
        if (!cancelled) setState({ status: 'error', message: getErrorMessage(error) })
      },
    )
    return () => {
      cancelled = true
    }
  }, [attempt])

  const reload = useCallback(() => {
    setState({ status: 'loading' })
    setAttempt((value) => value + 1)
  }, [])

  return { state, reload }
}
