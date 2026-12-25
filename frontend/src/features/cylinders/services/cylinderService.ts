import { ApiError } from '../../../shared/api/ApiError'
import { apiRequest } from '../../../shared/api/httpClient'
import { selectAdapter } from '../../../shared/api/serviceAdapter'
import type { ViewerIdentity } from '../../auth/types'
import { mockCylinderService } from './mockCylinderService'
import type {
  CylinderType,
  DebtCustomerQuery,
  DebtCustomerSummary,
  DepositListQuery,
  DepositPage,
  PageResult,
  RefundDepositInput,
  ShellDeposit,
} from '../types'

export interface CylinderService {
  listDebtCustomers(query: DebtCustomerQuery, viewer: ViewerIdentity): Promise<PageResult<DebtCustomerSummary>>
  listDeposits(query: DepositListQuery, viewer: ViewerIdentity): Promise<DepositPage>
  listHoldingDeposits(viewer: ViewerIdentity): Promise<readonly ShellDeposit[]>
  getRefundMethods(viewer: ViewerIdentity): Promise<readonly string[]>
  refundDeposit(input: RefundDepositInput, viewer: ViewerIdentity): Promise<ShellDeposit>
}

interface BackendShellDebtCustomer {
  customerId: string
  customerName: string
  customerPhone: string
  customerGroup: 'LE' | 'QUAN' | 'VANG_LAI'
  outstandingQuantity: number
  oldestBorrowedAt: string
  debts: {
    id: string
    cylinderType: CylinderType
    productName: string
    quantity: number
    returnedQuantity: number
    outstandingQuantity: number
    borrowedAt: string
    orderId: string | null
    orderCode: string
  }[]
}

const liveCylinderService: CylinderService = {
  async listDebtCustomers(query) {
    const page = await apiRequest<PageResult<BackendShellDebtCustomer>>('/api/v1/shells/debts', {
      query: {
        q: query.q || undefined,
        group: query.group || undefined,
        page: query.page,
        pageSize: query.pageSize,
      },
    })
    return {
      ...page,
      items: page.items.map((c) => {
        const customer = {
          id: c.customerId,
          name: c.customerName,
          phone: c.customerPhone,
          group: c.customerGroup,
        }
        const orders = c.debts
          .filter((d) => d.orderId)
          .map((d) => ({ id: d.orderId!, code: d.orderCode }))
        return {
          customer,
          outstandingQuantity: c.outstandingQuantity,
          oldestBorrowedAt: c.oldestBorrowedAt,
          orders,
          debts: c.debts.map((d) => ({
            id: d.id,
            customer,
            cylinderType: d.cylinderType,
            productName: d.productName,
            quantity: d.quantity,
            returnedQuantity: d.returnedQuantity,
            outstandingQuantity: d.outstandingQuantity,
            borrowedAt: d.borrowedAt,
            order: { id: d.orderId ?? d.id, code: d.orderCode },
          })),
        }
      }),
    }
  },
  listDeposits: (query) =>
    apiRequest<DepositPage>('/api/v1/shells/deposits', {
      query: { page: query.page, pageSize: query.pageSize },
    }),
  listHoldingDeposits: async () => [],
  getRefundMethods: async () => ['Tiền mặt'],
  async refundDeposit(): Promise<ShellDeposit> {
    throw new ApiError({
      status: 400,
      code: 'DEPOSIT_NOT_FOUND',
      message: 'Workflow v2 không phát sinh cọc vỏ mới; không tìm thấy khoản cọc cần hoàn.',
    })
  },
}

export const cylinderService: CylinderService = selectAdapter<CylinderService>({
  mock: mockCylinderService,
  live: liveCylinderService,
})
