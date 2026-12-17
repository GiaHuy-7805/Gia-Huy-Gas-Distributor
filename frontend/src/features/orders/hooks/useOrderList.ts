import { useCallback, useEffect, useState } from 'react'
import { getErrorMessage } from '../../../shared/api/errors'
import { orderRecordsService } from '../services/orderRecordsService'
import type { OrderListQuery, OrderSummary, OrderViewer, PageResult } from '../types'

export type OrderListState =
  | { phase: 'loading' }
  | { phase: 'error'; message: string }
  | { phase: 'ready'; result: PageResult<OrderSummary>; refreshing: boolean }

/** Tải danh sách theo bộ lọc; giữ dữ liệu cũ (mờ đi) khi đang tải lại để bảng không nhấp nháy. */
export function useOrderList(query: OrderListQuery, viewer: OrderViewer | null) {
  const [state, setState] = useState<OrderListState>({ phase: 'loading' })
  const [reloadToken, setReloadToken] = useState(0)
  const queryKey = JSON.stringify(query)
  const viewerKey = viewer ? `${viewer.id}|${viewer.roles.join(',')}` : ''

  useEffect(() => {
    if (!viewer) return
    let cancelled = false
    setState((previous) => (previous.phase === 'ready' ? { ...previous, refreshing: true } : { phase: 'loading' }))
    orderRecordsService
      .list(JSON.parse(queryKey) as OrderListQuery, viewer)
      .then((result) => {
        if (!cancelled) setState({ phase: 'ready', result, refreshing: false })
      })
      .catch((error: unknown) => {
        if (!cancelled) setState({ phase: 'error', message: getErrorMessage(error, 'Không tải được danh sách đơn hàng.') })
      })
    return () => {
      cancelled = true
    }
    // viewer được theo dõi qua viewerKey để tránh tải lại khi đối tượng đổi nhưng nội dung không đổi.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queryKey, viewerKey, reloadToken])

  const reload = useCallback(() => setReloadToken((token) => token + 1), [])
  return { state, reload }
}
