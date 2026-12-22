import { createUnavailableAdapter, selectAdapter } from '../../../shared/api/serviceAdapter'
import { createMockCatalogService, MOCK_BRANDS, MOCK_CATEGORIES } from '../mocks/catalogMock'
import type { CatalogService } from '../types'

const LIVE_REASON = 'Backend chưa có API thương hiệu/loại hàng. Đặt VITE_USE_MOCK=true để xem dữ liệu demo.'

/** Ranh giới dữ liệu thương hiệu. Khi backend có API, thay adapter `live` bằng bản gọi httpClient. */
export const brandService: CatalogService = selectAdapter<CatalogService>({
  mock: createMockCatalogService(MOCK_BRANDS, 'thương hiệu'),
  live: createUnavailableAdapter<CatalogService>('brandService', LIVE_REASON),
})

/** Ranh giới dữ liệu loại hàng. */
export const categoryService: CatalogService = selectAdapter<CatalogService>({
  mock: createMockCatalogService(MOCK_CATEGORIES, 'loại hàng', { requiresWarehouse: true }),
  live: createUnavailableAdapter<CatalogService>('categoryService', LIVE_REASON),
})
