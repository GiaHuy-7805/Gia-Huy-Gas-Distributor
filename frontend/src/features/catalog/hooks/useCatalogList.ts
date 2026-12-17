import { useCallback, useEffect, useState } from 'react'
import type { CatalogListParams, CatalogService, PageResult, CatalogItem } from '../types'

export type CatalogListState =
  | { status: 'loading'; data: PageResult<CatalogItem> | null }
  | { status: 'success'; data: PageResult<CatalogItem> }
  | { status: 'error'; data: PageResult<CatalogItem> | null; error: unknown }

/** Tải danh sách theo bộ lọc; bỏ qua kết quả cũ khi bộ lọc đổi nhanh. Giữ dữ liệu cũ trong lúc tải lại. */
export function useCatalogList(service: CatalogService, params: CatalogListParams) {
  const { search, status, page, pageSize } = params
  const [state, setState] = useState<CatalogListState>({ status: 'loading', data: null })
  const [reloadToken, setReloadToken] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    setState((previous) => ({ status: 'loading', data: previous.data }))
    service
      .list({ search, status, page, pageSize }, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setState({ status: 'success', data })
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return
        setState((previous) => ({ status: 'error', data: previous.data, error }))
      })
    return () => controller.abort()
  }, [service, search, status, page, pageSize, reloadToken])

  const reload = useCallback(() => setReloadToken((token) => token + 1), [])

  return { state, reload }
}
