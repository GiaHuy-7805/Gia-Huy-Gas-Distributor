import { CatalogResourceView } from '../components/CatalogResourceView'
import { useCatalogAccess } from '../hooks/useCatalogAccess'
import { brandService } from '../services/catalogService'

/** `/catalog/brands`: thương hiệu phục vụ nhập hàng và theo dõi tồn (BR-01). Không dùng để phân biệt khi nhận vỏ (BR-05). */
export function BrandsPage() {
  const access = useCatalogAccess('brands')
  return (
    <CatalogResourceView
      service={brandService}
      noun="thương hiệu"
      hint="Thương hiệu dùng để quản lý nhập hàng và theo dõi tồn kho. Khi nhận vỏ khách đưa, hệ thống không phân biệt thương hiệu (BR-05)."
      access={access}
    />
  )
}
