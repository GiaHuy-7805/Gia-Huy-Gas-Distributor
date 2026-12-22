import { useOutletContext } from 'react-router-dom'
import type { AuthUser } from '../../auth/types'
import { getCatalogAccess, type CatalogAccess, type CatalogResource } from '../permissions'

export interface CatalogOutletContext {
  user: AuthUser | null
}

/** Quyền được tính theo resource để loại hàng và thương hiệu có ma trận khác nhau. */
export function useCatalogAccess(resource: CatalogResource): CatalogAccess {
  const { user } = useOutletContext<CatalogOutletContext>()
  return getCatalogAccess(user, resource)
}
