import { useCallback, useEffect, useState } from 'react'
import type { PageResult } from '../../../shared/api/types'
import type { AuditListParams, AuditLogEntry, AuditService } from '../types'

export type AuditListState =
  | { status: 'loading'; data: PageResult<AuditLogEntry> | null }
  | { status: 'success'; data: PageResult<AuditLogEntry> }
  | { status: 'error'; data: PageResult<AuditLogEntry> | null; error: unknown }

/** Tải nhật ký theo bộ lọc/sắp xếp/trang; bỏ kết quả cũ khi tham số đổi; `enabled=false` thì không gọi. */
export function useAuditList(service: AuditService, params: AuditListParams, enabled: boolean) {
  const { search, actorId, module, action, dateFrom, dateTo, sortBy, sortDir, page, pageSize } = params
  const [state, setState] = useState<AuditListState>({ status: 'loading', data: null })
  const [reloadToken, setReloadToken] = useState(0)

  useEffect(() => {
    if (!enabled) return
    const controller = new AbortController()
    setState((previous) => ({ status: 'loading', data: previous.data }))
    service
      .list({ search, actorId, module, action, dateFrom, dateTo, sortBy, sortDir, page, pageSize }, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setState({ status: 'success', data })
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return
        setState((previous) => ({ status: 'error', data: previous.data, error }))
      })
    return () => controller.abort()
  }, [service, enabled, search, actorId, module, action, dateFrom, dateTo, sortBy, sortDir, page, pageSize, reloadToken])

  const reload = useCallback(() => setReloadToken((token) => token + 1), [])
  return { state, reload }
}
