import { CatalogResourceView } from '../components/CatalogResourceView'
import { useCatalogAccess } from '../hooks/useCatalogAccess'
import { brandService } from '../services/catalogService'

/** `/catalog/brands`: thương hiệu phục vụ nhập hàng và theo dõi tồn. Không dùng để phân biệt khi nhận vỏ. */
export function BrandsPage() {
  const access = useCatalogAccess('brands')
  return (
    <CatalogResourceView
      service={brandService}
      noun="thương hiệu"
      access={access}
    />
  )
}
