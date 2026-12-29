import { useCallback } from 'react'
import { useLoadState } from '../../../shared/hooks/useLoadState'
import { productService } from '../services/productService'

export function useProductCatalog() {
  const load = useCallback(() => productService.getCatalog(), [])
  return useLoadState(load)
}
