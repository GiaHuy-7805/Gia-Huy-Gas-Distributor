import { useCallback } from 'react'
import { useLoadState } from '../../../shared/hooks/useLoadState'
import { productService } from '../services/productService'

/** Loại hàng, thương hiệu và mức tồn tối thiểu mặc định cho bộ lọc và biểu mẫu. */
export function useProductCatalog() {
  const load = useCallback(() => productService.getCatalog(), [])
  return useLoadState(load)
}
