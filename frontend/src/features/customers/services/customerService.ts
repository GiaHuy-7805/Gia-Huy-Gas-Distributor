import { apiRequest } from '../../../shared/api/httpClient'
import type { Page } from '../../../shared/api/types'
import { selectAdapter } from '../../../shared/api/serviceAdapter'
import { mockCustomerService } from '../mocks/mockCustomerService'
import type {
  AgreedPrice,
  AgreedPriceInput,
  CustomerCreateInput,
  CustomerDetail,
  CustomerGroup,
  CustomerInput,
  CustomerListQuery,
  CustomerStatus,
  CustomerSummary,
  DebtMode,
  ProductRef,
} from '../types'

export interface CustomerService {
  list(query: CustomerListQuery): Promise<Page<CustomerSummary>>
  get(customerId: string): Promise<CustomerDetail>
  create(input: CustomerCreateInput): Promise<CustomerDetail>
  update(customerId: string, input: CustomerInput): Promise<CustomerDetail>
  setStatus(customerId: string, status: CustomerStatus): Promise<CustomerDetail>
  addAgreedPrice(customerId: string, input: AgreedPriceInput): Promise<AgreedPrice[]>
  endAgreedPrice(customerId: string, priceId: string, endDate: string): Promise<AgreedPrice[]>
  listProducts(): Promise<ProductRef[]>
}

interface BackendCustomerSummary {
  id: string
  code: string
  name: string
  phone: string
  address: string
  group: CustomerGroup
  status?: CustomerStatus
  allowDebt: boolean
  debtMode: DebtMode
  concurrentDebtThreshold: number
  consecutiveFullOntimePayments: number
  totalDebt: number
  overdueDebt: number
  shellBorrowedCount: number
}

interface BackendCustomerDetail {
  summary: BackendCustomerSummary
  agreedPrices: {
    id: string
    productId: string
    productName: string
    unit: string
    unitPrice: number
    effectiveFrom: string
    effectiveTo: string | null
    note: string
    createdAt: string
    createdBy: string
  }[]
  borrowedShells: { cylinderWeightKg: number; quantityOutstanding: number; updatedAt: string }[]
  orders?: {
    id: string
    code: string
    createdAt: string
    status: 'NHAP' | 'HOAN_THANH' | 'HUY'
    shellStatus: 'CHUA_XAC_NHAN' | 'MUA_VO' | 'DA_THU' | 'MUON_VO' | null
    deliveryType: 'TAI_CUA_HANG' | 'GIAO_TAN_NOI'
    lines: { productName: string; quantity: number; unitPrice: number }[]
    shellAmount: number
    total: number
    paid: number
    debt: number
  }[]
  debts?: {
    id: string
    label: string
    orderCode: string
    orderDate: string
    dueDate: string
    amount: number
    paid: number
    remaining: number
  }[]
  payments?: {
    id: string
    paidAt: string
    amount: number
    method: string
    appliedTo: string
    receivedBy: string
  }[]
}

const mapSummary = (row: BackendCustomerSummary): CustomerSummary => ({
  id: row.id,
  code: row.code,
  name: row.name,
  group: row.group,
  phone: row.phone,
  status: row.status ?? 'HOAT_DONG',
  credit: {
    allowCredit: row.allowDebt,
    creditLimit: 1_000_000,
    debtMode: row.debtMode,
    collectionPeriodDays: null,
    paymentDueDays: null,
  },
  debtMode: row.debtMode,
  concurrentDebtThreshold: row.concurrentDebtThreshold,
  consecutiveFullOntimePayments: row.consecutiveFullOntimePayments,
  totalDebt: row.totalDebt,
  overdueDebt: row.overdueDebt,
  shellBorrowedCount: row.shellBorrowedCount,
  depositHeld: 0,
  isDemo: false,
})

const mapDetail = (row: BackendCustomerDetail): CustomerDetail => ({
  ...mapSummary(row.summary),
  contactPerson: '',
  address: row.summary.address,
  note: '',
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
  shellDeclaration: null,
  orders: row.orders ?? [],
  debts: row.debts ?? [],
  payments: row.payments ?? [],
  shellDebts: row.borrowedShells.map((s) => ({
    id: `${row.summary.id}-${s.cylinderWeightKg}`,
    orderCode: `${s.cylinderWeightKg}kg`,
    productName: `Vỏ bình ${s.cylinderWeightKg}kg`,
    borrowedQuantity: s.quantityOutstanding,
    returnedQuantity: 0,
    outstandingQuantity: s.quantityOutstanding,
    since: s.updatedAt.slice(0, 10),
  })),
  deposits: [],
  agreedPrices: row.agreedPrices.map((p) => ({
    id: p.id,
    productId: p.productId,
    productName: p.productName,
    unit: p.unit,
    defaultPrice: p.unitPrice,
    mode: 'GIA_CO_DINH',
    value: p.unitPrice,
    note: p.note,
    startDate: p.effectiveFrom,
    endDate: p.effectiveTo,
    createdAt: p.createdAt,
    createdBy: p.createdBy,
  })),
})

const liveCustomerService: CustomerService = {
  async list(query) {
    const page = await apiRequest<Page<BackendCustomerSummary>>('/api/v1/customers', {
      query: {
        q: query.q || undefined,
        group: query.group === 'ALL' ? undefined : query.group,
        status: query.status === 'ALL' ? undefined : query.status,
        hasDebt: query.hasDebt || undefined,
        overdue: query.overdue || undefined,
        borrowingShell: query.borrowingShell || undefined,
        page: query.page,
        pageSize: query.pageSize,
      },
    })
    return { ...page, items: page.items.map(mapSummary) }
  },
  get: async (customerId) => mapDetail(await apiRequest<BackendCustomerDetail>(`/api/v1/customers/${customerId}`)),
  create: async (input) => mapDetail(await apiRequest<BackendCustomerDetail>('/api/v1/customers', {
    method: 'POST',
    body: { name: input.name, phone: input.phone, address: input.address, group: input.group, allowDebt: input.credit.allowCredit },
  })),
  update: async (customerId, input) => mapDetail(await apiRequest<BackendCustomerDetail>(`/api/v1/customers/${customerId}`, {
    method: 'PUT',
    body: { name: input.name, phone: input.phone, address: input.address, group: input.group, allowDebt: input.credit.allowCredit },
  })),
  setStatus: async (customerId, status) => mapDetail(await apiRequest<BackendCustomerDetail>(`/api/v1/customers/${customerId}/status`, {
    method: 'PATCH',
    body: { status },
  })),
  async addAgreedPrice(customerId, input) {
    const updated = await apiRequest<BackendCustomerDetail>(`/api/v1/customers/${customerId}/agreed-prices`, {
      method: 'POST',
      body: { productId: input.productId, unitPrice: input.value, effectiveFrom: input.startDate, effectiveTo: input.endDate, note: input.note },
    })
    return mapDetail(updated).agreedPrices
  },
  async endAgreedPrice(customerId, priceId, endDate) {
    const updated = await apiRequest<BackendCustomerDetail>(`/api/v1/customers/${customerId}/agreed-prices/${priceId}/end`, {
      method: 'PATCH',
      body: { endDate },
    })
    return mapDetail(updated).agreedPrices
  },
  async listProducts() {
    const page = await apiRequest<Page<{ id: string; name: string; unit: string; currentPrice: number | null }>>('/api/v1/products', {
      query: { page: 1, pageSize: 100 },
    })
    return page.items.map((p) => ({ id: p.id, name: p.name, unit: p.unit, defaultPrice: p.currentPrice ?? 0 }))
  },
}

export const customerService: CustomerService = selectAdapter<CustomerService>({
  mock: mockCustomerService,
  live: liveCustomerService,
})
