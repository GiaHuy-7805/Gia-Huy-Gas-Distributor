import { CatalogResourceView } from '../components/CatalogResourceView'
import { useCatalogAccess } from '../hooks/useCatalogAccess'
import { categoryService } from '../services/catalogService'

/** `/catalog/categories`: loại hàng (ví dụ Gas lớn, Gas nhỏ, Gạo, Nước là dữ liệu minh họa, không phải danh sách cố định). */
export function CategoriesPage() {
  const access = useCatalogAccess('categories')
  return (
    <CatalogResourceView
      service={categoryService}
      noun="loại hàng"
      access={access}
      withWarehouse
    />
  )
}
