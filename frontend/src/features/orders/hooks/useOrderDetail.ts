import { useCallback, useEffect, useState } from 'react'
import { ApiError } from '../../../shared/api/ApiError'
import { getErrorMessage } from '../../../shared/api/errors'
import { orderRecordsService } from '../services/orderRecordsService'
import type { OrderDetail, OrderViewer } from '../types'

export type OrderDetailState =
  | { phase: 'loading' }
  | { phase: 'error'; message: string; status: number | null }
  | { phase: 'ready'; order: OrderDetail }

export function useOrderDetail(orderId: string | undefined, viewer: OrderViewer | null) {
  const [state, setState] = useState<OrderDetailState>({ phase: 'loading' })
  const [reloadToken, setReloadToken] = useState(0)
  const viewerKey = viewer ? `${viewer.id}|${viewer.roles.join(',')}` : ''

  useEffect(() => {
    if (!viewer || !orderId) return
    let cancelled = false
    setState({ phase: 'loading' })
    orderRecordsService
      .get(orderId, viewer)
      .then((order) => {
        if (!cancelled) setState({ phase: 'ready', order })
      })
      .catch((error: unknown) => {
        if (cancelled) return
        setState({
          phase: 'error',
          message: getErrorMessage(error, 'Không tải được đơn hàng.'),
          status: error instanceof ApiError ? error.status : null,
        })
      })
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderId, viewerKey, reloadToken])

  const reload = useCallback(() => setReloadToken((token) => token + 1), [])
  /** Dùng sau khi hoàn thành/hủy: backend trả đơn đã cập nhật. */
  const replaceOrder = useCallback((order: OrderDetail) => setState({ phase: 'ready', order }), [])
  return { state, reload, replaceOrder }
}
