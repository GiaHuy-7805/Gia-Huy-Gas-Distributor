import { FilterX, Search } from 'lucide-react'
import { useId } from 'react'
import { Button, Card, CardContent, Input, Label, Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../../shared/ui'
import type { CatalogData, ProductListQuery } from '../types'

const ALL = '__ALL__'

interface ProductFiltersProps {
  query: ProductListQuery
  catalog: CatalogData
  searchText: string
  onSearchText: (text: string) => void
  onChange: (patch: Partial<ProductListQuery>) => void
  onClear: () => void
  canClear: boolean
}

export function ProductFilters({ query, catalog, searchText, onSearchText, onChange, onClear, canClear }: ProductFiltersProps) {
  const id = useId()
  return (
    <Card>
      <CardContent className="p-4">
        <form role="search" aria-label="Lọc sản phẩm" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-[minmax(0,2fr)_repeat(4,minmax(0,1fr))_auto]" onSubmit={(event) => event.preventDefault()}>
          <div className="space-y-1.5 sm:col-span-2 xl:col-span-1">
            <Label htmlFor={`${id}-q`}>Tìm theo mã hoặc tên</Label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
              <Input id={`${id}-q`} type="search" className="pl-9" placeholder="Ví dụ: GAS12 hoặc gạo st25" value={searchText} onChange={(event) => onSearchText(event.target.value)} />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor={`${id}-cat`}>Loại hàng</Label>
            <Select value={query.categoryId || ALL} onValueChange={(value) => onChange({ categoryId: value === ALL ? '' : value, page: 1 })}>
              <SelectTrigger id={`${id}-cat`}><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>Tất cả loại</SelectItem>
                {catalog.categories.map((category) => <SelectItem key={category.id} value={category.id}>{category.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor={`${id}-brand`}>Thương hiệu</Label>
            <Select value={query.brandId || ALL} onValueChange={(value) => onChange({ brandId: value === ALL ? '' : value, page: 1 })}>
              <SelectTrigger id={`${id}-brand`}><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>Tất cả thương hiệu</SelectItem>
                {catalog.brands.map((brand) => <SelectItem key={brand.id} value={brand.id}>{brand.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor={`${id}-container`}>Vỏ bình</Label>
            <Select value={query.container} onValueChange={(value) => onChange({ container: value as ProductListQuery['container'], page: 1 })}>
              <SelectTrigger id={`${id}-container`}><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Có vỏ và không vỏ</SelectItem>
                <SelectItem value="YES">Có vỏ</SelectItem>
                <SelectItem value="NO">Không có vỏ</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor={`${id}-status`}>Trạng thái</Label>
            <Select value={query.status} onValueChange={(value) => onChange({ status: value as ProductListQuery['status'], page: 1 })}>
              <SelectTrigger id={`${id}-status`}><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Tất cả</SelectItem>
                <SelectItem value="DANG_KINH_DOANH">Đang kinh doanh</SelectItem>
                <SelectItem value="NGUNG_KINH_DOANH">Ngừng kinh doanh</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="flex items-end">
            <Button type="button" variant="outline" disabled={!canClear} onClick={onClear}>
              <FilterX className="h-4 w-4" aria-hidden="true" /> Xóa lọc
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  )
}
