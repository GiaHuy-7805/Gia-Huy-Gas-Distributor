import { useOutletContext } from 'react-router-dom'
import type { CatalogAccess } from '../permissions'

export interface CatalogOutletContext {
  access: CatalogAccess
  categoryAccess: CatalogAccess
  /** Tăng sau mỗi lần tạo mới từ nút "Tạo thêm". */
  createdVersion: number
}

/** Quyền của người đang xem, do `CatalogPage` tính một lần và truyền xuống các tab. */
export function useCatalogAccess(): CatalogAccess {
  return useOutletContext<CatalogOutletContext>().access
}

export function useCatalogCreated(): Pick<CatalogOutletContext, 'createdVersion'> {
  return useOutletContext<CatalogOutletContext>()
}

export function useCategoryAccess(): CatalogAccess {
  return useOutletContext<CatalogOutletContext>().categoryAccess
}
