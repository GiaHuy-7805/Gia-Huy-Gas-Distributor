import { useOutletContext } from 'react-router-dom'
import type { AuthUser } from '../../auth/types'
import { getCatalogAccess, type CatalogAccess, type CatalogResource } from '../permissions'

export interface CatalogOutletContext {
  user: AuthUser | null
  createdVersion: number
}

export function useCatalogAccess(resource: CatalogResource): CatalogAccess {
  const { user } = useOutletContext<CatalogOutletContext>()
  return getCatalogAccess(user, resource)
}

export function useCatalogCreated(): Pick<CatalogOutletContext, 'createdVersion'> {
  return useOutletContext<CatalogOutletContext>()
}
