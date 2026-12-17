import { useCallback, useEffect, useState } from 'react'
import { getErrorMessage } from '../../../shared/api/errors'
import { orderService } from '../services/orderService'
import type { OrderConfig, Shipper } from '../types'

export type ReferenceDataState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; config: OrderConfig; shippers: readonly Shipper[] }

/** Tải danh mục thanh toán, mức cọc và danh sách người giao đang làm khi mở màn Tạo đơn. */
export function useOrderReferenceData(): { state: ReferenceDataState; reload: () => void } {
  const [state, setState] = useState<ReferenceDataState>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let cancelled = false
    Promise.all([orderService.getOrderConfig(), orderService.listActiveShippers()]).then(
      ([config, shippers]) => {
        if (!cancelled) setState({ status: 'ready', config, shippers })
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
