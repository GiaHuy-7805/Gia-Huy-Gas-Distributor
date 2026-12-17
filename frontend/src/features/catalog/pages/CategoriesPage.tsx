import { CatalogResourceView } from '../components/CatalogResourceView'
import { useCatalogAccess } from '../hooks/useCatalogAccess'
import { categoryService } from '../services/catalogService'

/** `/catalog/categories`: loại hàng (ví dụ Gas lớn, Gas nhỏ, Gạo, Nước là dữ liệu minh họa, không phải danh sách cố định). */
export function CategoriesPage() {
  const access = useCatalogAccess()
  return (
    <CatalogResourceView
      service={categoryService}
      noun="loại hàng"
      hint="Mỗi sản phẩm thuộc một loại hàng và một thương hiệu (BR-01). Danh sách loại hàng do chủ cửa hàng và quản lý tự cấu hình."
      access={access}
    />
  )
}
