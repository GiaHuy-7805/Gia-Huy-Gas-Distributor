import { useOutletContext } from 'react-router-dom'
import type { AuthUser } from '../../auth/types'
import { getCatalogAccess, type CatalogAccess, type CatalogResource } from '../permissions'

export interface CatalogOutletContext {
  user: AuthUser | null
  /** Tăng sau mỗi lần tạo mới từ nút "Tạo thêm". */
  createdVersion: number
}

/** Quyền được tính theo resource để loại hàng và thương hiệu có ma trận khác nhau. */
export function useCatalogAccess(resource: CatalogResource): CatalogAccess {
  const { user } = useOutletContext<CatalogOutletContext>()
  return getCatalogAccess(user, resource)
}

export function useCatalogCreated(): Pick<CatalogOutletContext, 'createdVersion'> {
  return useOutletContext<CatalogOutletContext>()
}
