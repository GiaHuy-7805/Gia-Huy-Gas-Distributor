import { apiRequest } from '../../../shared/api/httpClient'
import { selectAdapter } from '../../../shared/api/serviceAdapter'
import { createMockCatalogService, MOCK_BRANDS, MOCK_CATEGORIES } from '../mocks/catalogMock'
import type { CatalogItem, CatalogService, PageResult, WarehouseCode } from '../types'

interface BackendCatalogRow {
  id: string
  code: string
  name: string
  description?: string
  warehouseCode?: string
  status: 'ACTIVE' | 'INACTIVE'
  productCount: number
  updatedAt: string
}

function toWarehouseCode(code?: string): WarehouseCode | undefined {
  if (!code) return undefined
  if (code === 'WH-GAS' || code === 'KHO_GAS') return 'KHO_GAS'
  if (code === 'WH-GAO' || code === 'KHO_GAO') return 'KHO_GAO'
  if (code === 'WH-NUOC' || code === 'KHO_NUOC') return 'KHO_NUOC'
  return undefined
}

const mapRow = (row: BackendCatalogRow): CatalogItem => ({
  id: row.id,
  code: row.code,
  name: row.name,
  description: row.description ?? '',
  status: row.status,
  productCount: row.productCount,
  updatedAt: row.updatedAt,
  ...(row.warehouseCode ? { warehouse: toWarehouseCode(row.warehouseCode) } : {}),
})

function createLiveCatalogService(path: '/api/v1/brands' | '/api/v1/categories'): CatalogService {
  return {
    async list(params, signal) {
      const page = await apiRequest<PageResult<BackendCatalogRow>>(path, {
        query: {
          search: params.search || undefined,
          status: params.status === 'ALL' ? undefined : params.status,
          page: params.page,
          pageSize: params.pageSize,
        },
        signal,
      })
      return { ...page, items: page.items.map(mapRow) }
    },
    async create(input) {
      const created = await apiRequest<BackendCatalogRow>(path, {
        method: 'POST',
        body: {
          code: input.code,
          name: input.name,
          description: input.description,
          status: input.status,
          ...(input.warehouse ? { warehouseCode: input.warehouse } : {}),
        },
      })
      return mapRow(created)
    },
    async update(id, input) {
      const updated = await apiRequest<BackendCatalogRow>(`${path}/${id}`, {
        method: 'PUT',
        body: {
          code: input.code,
          name: input.name,
          description: input.description,
          status: input.status,
          ...(input.warehouse ? { warehouseCode: input.warehouse } : {}),
        },
      })
      return mapRow(updated)
    },
    async remove(id) {
      await apiRequest<void>(`${path}/${id}`, { method: 'DELETE' })
    },
  }
}

export const brandService: CatalogService = selectAdapter<CatalogService>({
  mock: createMockCatalogService(MOCK_BRANDS, 'thương hiệu'),
  live: createLiveCatalogService('/api/v1/brands'),
})

export const categoryService: CatalogService = selectAdapter<CatalogService>({
  mock: createMockCatalogService(MOCK_CATEGORIES, 'loại hàng', { requiresWarehouse: true }),
  live: createLiveCatalogService('/api/v1/categories'),
})
