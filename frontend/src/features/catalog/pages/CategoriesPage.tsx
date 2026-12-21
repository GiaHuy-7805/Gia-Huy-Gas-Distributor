import { CatalogResourceView } from '../components/CatalogResourceView'
import { useCategoryAccess } from '../hooks/useCatalogAccess'
import { categoryService } from '../services/catalogService'

/** `/catalog/categories`: loại hàng (ví dụ Gas lớn, Gas nhỏ, Gạo, Nước là dữ liệu minh họa, không phải danh sách cố định). */
export function CategoriesPage() {
  const access = useCategoryAccess()
  return (
    <CatalogResourceView
      service={categoryService}
      noun="loại hàng"
      hint="Mỗi sản phẩm thuộc một loại hàng và một thương hiệu (BR-01). Mỗi loại hàng gắn cố định một kho; chỉ chủ cửa hàng được thêm, sửa."
      access={access}
      withWarehouse
    />
  )
}
