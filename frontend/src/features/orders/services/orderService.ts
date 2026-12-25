import { apiRequest } from '../../../shared/api/httpClient'
import { selectAdapter } from '../../../shared/api/serviceAdapter'
import type { PageResult } from '../../../shared/api/types'
import type {
  CreateDraftOrderRequest,
  Customer,
  OrderConfig,
  OrderDetail,
  OrderViewer,
  Product,
  ProductCategory,
  ShellPricing,
} from '../types'
import { mapOrderDetail, type BackendOrderDetail } from './orderMapper'
import { createMockOrderService } from './orderMockAdapter'

export interface OrderService {
  getOrderConfig(): Promise<OrderConfig>
  searchCustomers(query: string): Promise<Customer[]>
  searchProducts(query: string): Promise<Product[]>
  createDraftOrder(request: CreateDraftOrderRequest, viewer: OrderViewer): Promise<OrderDetail>
}

interface BackendCustomerRow {
  id: string
  code: string
  name: string
  phone: string
  address: string
  group: Customer['group']
  allowDebt: boolean
  debtMode: 'TUNG_DON' | 'THEO_KY'
  concurrentDebtThreshold: number
  consecutiveFullOntimePayments: number
  totalDebt: number
  shellBorrowedCount: number
}

interface BackendProductRow {
  id: string
  code: string
  name: string
  brandName: string
  categoryCode: ProductCategory
  unit: string
  currentPrice: number | null
  hasContainer: boolean
  stockFull: number
  stockEmpty: number | null
}

const liveOrderService: OrderService = {
  async getOrderConfig() {
    const params = await apiRequest<{ shellPricing: ShellPricing; defaultDebtLimit: number; debtReminderDays: number }>(
      '/api/v1/settings/parameters',
    )
    return {
      shellPricing: params.shellPricing,
      defaultDebtLimit: params.defaultDebtLimit,
      debtReminderDays: params.debtReminderDays,
    }
  },
  async searchCustomers(query) {
    const page = await apiRequest<PageResult<BackendCustomerRow>>('/api/v1/customers', {
      query: { q: query || undefined, page: 1, pageSize: 20 },
    })
    return page.items.map((c) => ({
      id: c.id,
      code: c.code,
      name: c.name,
      phone: c.phone,
      address: c.address,
      group: c.group,
      isNew: false,
      allowCredit: c.allowDebt,
      creditLimit: 1_000_000,
      debtMode: c.debtMode,
      concurrentDebtThreshold: c.concurrentDebtThreshold,
      consecutiveFullOntimePayments: c.consecutiveFullOntimePayments,
      currentDebt: c.totalDebt,
      borrowedContainers: c.shellBorrowedCount,
      depositHeld: 0,
      negotiatedPrices: [],
    }))
  },
  async searchProducts(query) {
    const page = await apiRequest<PageResult<BackendProductRow>>('/api/v1/products', {
      query: { search: query || undefined, status: 'DANG_KINH_DOANH', page: 1, pageSize: 100 },
    })
    return page.items.map((p) => ({
      id: p.id,
      code: p.code,
      name: p.name,
      brand: p.brandName,
      category: p.categoryCode,
      unit: p.unit,
      defaultPrice: p.currentPrice ?? 0,
      hasContainer: p.hasContainer,
      stockFull: p.stockFull,
      stockEmpty: p.stockEmpty,
    }))
  },
  async createDraftOrder(request) {
    const dto = await apiRequest<BackendOrderDetail>('/api/v1/orders', {
      method: 'POST',
      body: request,
    })
    return mapOrderDetail(dto)
  },
}

export const orderService: OrderService = selectAdapter<OrderService>({
  mock: createMockOrderService(),
  live: liveOrderService,
})
