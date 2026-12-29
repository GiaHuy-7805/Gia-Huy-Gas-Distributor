export type ProductStatus = 'DANG_KINH_DOANH' | 'NGUNG_KINH_DOANH'

export interface CatalogCategory {
  id: string
  code: string
  name: string
}

export interface CatalogBrand {
  id: string
  name: string
}

export interface CatalogData {
  categories: readonly CatalogCategory[]
  brands: readonly CatalogBrand[]
  defaultMinStockByCategory: Readonly<Record<string, number>>
}

export interface PriceEntry {
  id: string
  price: number
  validFrom: string
  createdAt: string
  createdBy: string
  note: string
}

export type PriceEntryState = 'CURRENT' | 'SCHEDULED' | 'EXPIRED'

export interface StockSummary {
  full: number
  empty: number | null
}

export interface ProductSummary {
  id: string
  code: string
  name: string
  categoryId: string
  categoryName: string
  brandId: string
  brandName: string
  unit: string
  hasContainer: boolean
  status: ProductStatus
  currentPrice: number | null
  nextPrice: { price: number; validFrom: string } | null
  minStock: number | null
  effectiveMinStock: number | null
  imageUrl?: string | null
}

export interface ProductDetail extends ProductSummary {
  description: string
  priceHistory: readonly PriceEntry[]
  stock: StockSummary
  hasTransactions: boolean
  createdAt: string
  updatedAt: string
}

export const PRODUCT_SORT_KEYS = ['code', 'name', 'category', 'brand', 'unit', 'hasContainer', 'price', 'minStock', 'status'] as const
export type ProductSortKey = (typeof PRODUCT_SORT_KEYS)[number]
export type SortDirection = 'asc' | 'desc'

export const PRODUCT_PAGE_SIZES = [10, 20, 50] as const

export interface ProductListQuery {
  q: string
  categoryId: string
  brandId: string
  container: 'ALL' | 'YES' | 'NO'
  status: 'ALL' | ProductStatus
  sort: ProductSortKey
  dir: SortDirection
  page: number
  pageSize: number
}

export interface ProductListResult {
  items: readonly ProductSummary[]
  total: number
  page: number
  pageSize: number
}

export interface ProductFormValues {
  code: string
  name: string
  categoryId: string
  brandId: string
  description: string
  imageUrl: string
  unit: string
  hasContainer: boolean
  minStock: string
  status: ProductStatus
  initialPrice: string
  priceStartDate: string
}

export type ProductFieldErrors = Partial<Record<keyof ProductFormValues, string>>

export interface CreateProductInput {
  code: string
  name: string
  categoryId: string
  brandId: string
  description: string
  imageUrl?: string | null
  unit: string
  hasContainer: boolean
  minStock?: number | null
  status: ProductStatus
  initialPrice?: { price: number; validFrom: string }
}

export type UpdateProductInput = Omit<CreateProductInput, 'initialPrice'>

export interface SchedulePriceInput {
  price: number
  validFrom: string
  note: string
}
