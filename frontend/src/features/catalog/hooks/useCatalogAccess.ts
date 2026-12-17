import { useOutletContext } from 'react-router-dom'
import type { CatalogAccess } from '../permissions'

export interface CatalogOutletContext {
  access: CatalogAccess
}

/** Quyền của người đang xem, do `CatalogPage` tính một lần và truyền xuống các tab. */
export function useCatalogAccess(): CatalogAccess {
  return useOutletContext<CatalogOutletContext>().access
}
