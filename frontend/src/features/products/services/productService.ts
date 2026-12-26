import { apiRequest } from '../../../shared/api/httpClient'
import { selectAdapter } from '../../../shared/api/serviceAdapter'
import type { PageResult } from '../../../shared/api/types'
import type {
  CatalogData, CreateProductInput, ProductDetail, ProductListQuery, ProductListResult, ProductStatus, SchedulePriceInput,
  UpdateProductInput,
} from '../types'
import { createMockProductService } from './productMockAdapter'

export interface ProductService {
  getCatalog(): Promise<CatalogData>
  listProducts(query: ProductListQuery): Promise<ProductListResult>
  getProduct(productId: string): Promise<ProductDetail>
  createProduct(input: CreateProductInput): Promise<ProductDetail>
  updateProduct(productId: string, input: UpdateProductInput): Promise<ProductDetail>
  setProductStatus(productId: string, status: ProductStatus): Promise<ProductDetail>
  schedulePrice(productId: string, input: SchedulePriceInput): Promise<ProductDetail>
  deleteProduct(productId: string): Promise<void>
}

interface BackendProductSummary {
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
  nextPrice: number | null
  effectiveMinStock: number
  stockFull: number
  stockEmpty: number | null
  imageUrl?: string | null
}

interface BackendProductDetail extends BackendProductSummary {
  description: string
  hasTransactions: boolean
  priceHistory: { id: string; price: number; validFrom: string; createdAt: string; createdBy: string; note: string }[]
  createdAt: string
  updatedAt: string
}

const mapSummary = (row: BackendProductSummary) => ({
  id: row.id,
  code: row.code,
  name: row.name,
  categoryId: row.categoryId,
  categoryName: row.categoryName,
  brandId: row.brandId,
  brandName: row.brandName,
  unit: row.unit,
  hasContainer: row.hasContainer,
  status: row.status,
  currentPrice: row.currentPrice,
  nextPrice: row.nextPrice ? { price: row.nextPrice, validFrom: '' } : null,
  minStock: null,
  effectiveMinStock: row.effectiveMinStock,
  imageUrl: row.imageUrl ?? null,
})

const mapDetail = (row: BackendProductDetail): ProductDetail => ({
  ...mapSummary(row),
  description: row.description,
  priceHistory: row.priceHistory,
  stock: { full: row.stockFull, empty: row.stockEmpty },
  hasTransactions: row.hasTransactions,
  createdAt: row.createdAt,
  updatedAt: row.updatedAt,
})

const liveProductService: ProductService = {
  async getCatalog() {
    const [categories, brands] = await Promise.all([
      apiRequest<PageResult<{ id: string; code: string; name: string; minStockDefault: number }>>('/api/v1/categories', { query: { page: 1, pageSize: 100 } }),
      apiRequest<PageResult<{ id: string; name: string }>>('/api/v1/brands', { query: { page: 1, pageSize: 100 } }),
    ])
    return {
      categories: categories.items.map((c) => ({ id: c.id, code: c.code, name: c.name })),
      brands: brands.items.map((b) => ({ id: b.id, name: b.name })),
      defaultMinStockByCategory: Object.fromEntries(categories.items.map((c) => [c.id, c.minStockDefault])),
    }
  },
  async listProducts(query) {
    const page = await apiRequest<PageResult<BackendProductSummary>>('/api/v1/products', {
      query: {
        search: query.q || undefined,
        categoryId: query.categoryId || undefined,
        brandId: query.brandId || undefined,
        hasShell: query.container === 'ALL' ? undefined : query.container === 'YES',
        status: query.status === 'ALL' ? undefined : query.status,
        page: query.page,
        pageSize: query.pageSize,
      },
    })
    return { items: page.items.map(mapSummary), total: page.total, page: page.page, pageSize: page.pageSize }
  },
  getProduct: async (productId) => mapDetail(await apiRequest<BackendProductDetail>(`/api/v1/products/${productId}`)),
  createProduct: async (input) => mapDetail(await apiRequest<BackendProductDetail>('/api/v1/products', { method: 'POST', body: input })),
  updateProduct: async (productId, input) => mapDetail(await apiRequest<BackendProductDetail>(`/api/v1/products/${productId}`, { method: 'PUT', body: input })),
  setProductStatus: async (productId, status) => mapDetail(await apiRequest<BackendProductDetail>(`/api/v1/products/${productId}/status`, { method: 'PATCH', body: { status } })),
  schedulePrice: async (productId, input) => mapDetail(await apiRequest<BackendProductDetail>(`/api/v1/products/${productId}/prices`, { method: 'POST', body: input })),
  deleteProduct: (productId) => apiRequest<void>(`/api/v1/products/${productId}`, { method: 'DELETE' }),
}

export const productService: ProductService = selectAdapter<ProductService>({
  mock: createMockProductService(),
  live: liveProductService,
})
