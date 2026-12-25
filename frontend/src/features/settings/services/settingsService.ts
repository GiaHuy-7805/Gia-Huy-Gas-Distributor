import { apiRequest } from '../../../shared/api/httpClient'
import { selectAdapter } from '../../../shared/api/serviceAdapter'
import type { PageResult } from '../../../shared/api/types'
import type {
  CatalogsPayload,
  EditableCatalogs,
  PriceHistory,
  ProductPriceRow,
  SchedulePriceInput,
  StoreProfile,
  SystemParameters,
} from '../types'
import { createMockSettingsService } from '../mocks/settingsMock'

export interface SettingsService {
  getStoreProfile(): Promise<StoreProfile>
  saveStoreProfile(profile: StoreProfile): Promise<StoreProfile>

  listProductPrices(): Promise<ProductPriceRow[]>
  getPriceHistory(productId: string): Promise<PriceHistory>
  schedulePrice(productId: string, input: SchedulePriceInput): Promise<ProductPriceRow>

  getSystemParameters(): Promise<SystemParameters>
  saveSystemParameters(parameters: SystemParameters): Promise<SystemParameters>

  getCatalogs(): Promise<CatalogsPayload>
  saveCatalogs(editable: EditableCatalogs): Promise<CatalogsPayload>
}

interface BackendProductRow {
  id: string
  name: string
  categoryName: string
  brandName: string
  hasContainer: boolean
  currentPrice: number | null
  nextPrice: number | null
}

interface BackendPriceEntry {
  id: string
  price: number
  validFrom: string
  createdAt: string
  createdBy: string
  note: string
}

const liveSettingsService: SettingsService = {
  getStoreProfile: () => apiRequest<StoreProfile>('/api/v1/settings/store-profile'),
  saveStoreProfile: (profile) => apiRequest<StoreProfile>('/api/v1/settings/store-profile', { method: 'PUT', body: profile }),
  async listProductPrices() {
    const page = await apiRequest<PageResult<BackendProductRow>>('/api/v1/products', { query: { page: 1, pageSize: 100 } })
    return page.items.map((p) => ({
      productId: p.id,
      productName: p.name,
      categoryName: p.categoryName,
      brandName: p.brandName,
      hasContainer: p.hasContainer,
      currentPrice: p.currentPrice ?? 0,
      currentEffectiveFrom: '',
      nextPrice: p.nextPrice ? { price: p.nextPrice, effectiveFrom: '' } : null,
    }))
  },
  async getPriceHistory(productId) {
    const [detail, prices] = await Promise.all([
      apiRequest<{ name: string }>(`/api/v1/products/${productId}`),
      apiRequest<BackendPriceEntry[]>(`/api/v1/products/${productId}/prices`),
    ])
    return {
      productName: detail.name,
      versions: prices.map((p) => ({
        id: p.id,
        price: p.price,
        effectiveFrom: p.validFrom,
        createdBy: p.createdBy,
        createdAt: p.createdAt,
        note: p.note || undefined,
      })),
    }
  },
  async schedulePrice(productId, input) {
    const updated = await apiRequest<BackendProductRow>(`/api/v1/products/${productId}/prices`, {
      method: 'POST',
      body: { price: input.price, validFrom: input.effectiveFrom, note: input.note },
    })
    return {
      productId: updated.id,
      productName: updated.name,
      categoryName: updated.categoryName,
      brandName: updated.brandName,
      hasContainer: updated.hasContainer,
      currentPrice: updated.currentPrice ?? 0,
      currentEffectiveFrom: input.effectiveFrom,
      nextPrice: null,
    }
  },
  getSystemParameters: () => apiRequest<SystemParameters>('/api/v1/settings/parameters'),
  saveSystemParameters: (parameters) => apiRequest<SystemParameters>('/api/v1/settings/parameters', { method: 'PUT', body: parameters }),
  async getCatalogs() {
    const categories = await apiRequest<PageResult<{ name: string }>>('/api/v1/categories', { query: { page: 1, pageSize: 100 } })
    return {
      editable: {
        paymentMethods: [{ id: 'pm-cash', name: 'Tiền mặt', active: true }],
        customerGroups: [
          { code: 'LE', description: 'Khách lẻ (hộ gia đình)' },
          { code: 'QUAN', description: 'Khách quán (nấu bán, có giá thỏa thuận)' },
        ],
      },
      readonly: { productCategories: categories.items.map((c) => c.name) },
    }
  },
  saveCatalogs: async (editable) => ({ editable, readonly: { productCategories: [] } }),
}

export const settingsService: SettingsService = selectAdapter<SettingsService>({
  mock: createMockSettingsService(),
  live: liveSettingsService,
})
