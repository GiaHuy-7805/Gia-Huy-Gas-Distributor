import { CatalogResourceView } from '../components/CatalogResourceView'
import { useCatalogAccess } from '../hooks/useCatalogAccess'
import { categoryService } from '../services/catalogService'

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
