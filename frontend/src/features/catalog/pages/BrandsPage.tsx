import { CatalogResourceView } from '../components/CatalogResourceView'
import { useCatalogAccess } from '../hooks/useCatalogAccess'
import { brandService } from '../services/catalogService'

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
