import { ApiError } from '../../../shared/api/ApiError'
import { apiRequest } from '../../../shared/api/httpClient'
import { selectAdapter } from '../../../shared/api/serviceAdapter'
import type { PageResult } from '../../../shared/api/types'
import type {
  AssignShipperInput,
  CancelOrderInput,
  ConfirmOrderInput,
  ConfirmPaymentInput,
  ConfirmShellInput,
  CreateDraftOrderRequest,
  DeliveryPerson,
  OrderDetail,
  OrderFilterOptions,
  OrderListQuery,
  OrderSummary,
  OrderViewer,
  StaffRef,
} from '../types'
import { mockOrderService } from './mockOrderService'
import {
  buildConfirmOrderPayload,
  mapOrderDetail,
  mapOrderSummary,
  type BackendOrderDetail,
  type BackendOrderSummary,
} from './orderMapper'

/** Tra cứu, hoàn thành, hủy đơn. Luồng TẠO đơn nằm ở `orderService.ts`. */
export interface OrderRecordsService {
  list(query: OrderListQuery, viewer: OrderViewer): Promise<PageResult<OrderSummary>>
  get(orderId: string, viewer: OrderViewer): Promise<OrderDetail>
  getFilterOptions(viewer: OrderViewer): Promise<OrderFilterOptions>
  assignShipper(orderId: string, input: AssignShipperInput, viewer: OrderViewer): Promise<OrderDetail>
  confirmShell(orderId: string, input: ConfirmShellInput, viewer: OrderViewer): Promise<OrderDetail>
  returnShell(orderId: string, quantity: number, viewer: OrderViewer): Promise<OrderDetail>
  confirmPayment(orderId: string, input: ConfirmPaymentInput, viewer: OrderViewer): Promise<OrderDetail>
  confirmStorePayout(orderId: string, viewer: OrderViewer): Promise<OrderDetail>
  complete(orderId: string, viewer: OrderViewer): Promise<OrderDetail>
  cancel(orderId: string, input: CancelOrderInput, viewer: OrderViewer): Promise<OrderDetail>
  updateDraft(orderId: string, request: CreateDraftOrderRequest, viewer: OrderViewer): Promise<OrderDetail>
  confirmOrder(orderId: string, input: ConfirmOrderInput, viewer: OrderViewer): Promise<{ order: OrderDetail; supplement: OrderDetail | null }>
}

const liveOrderRecordsService: OrderRecordsService = {
  async list(query: OrderListQuery) {
    const page = await apiRequest<PageResult<BackendOrderSummary>>('/api/v1/orders', {
      query: {
        q: query.q || undefined,
        status: query.status || undefined,
        paymentStatus: query.paymentStatus || undefined,
        shellStatus: query.shellStatus || undefined,
        sellerId: query.sellerId || undefined,
        shipperId: query.shipperId || undefined,
        dateFrom: query.dateFrom || undefined,
        dateTo: query.dateTo || undefined,
        sortBy: query.sortBy || undefined,
        sortDir: query.sortDir || undefined,
        page: query.page,
        pageSize: query.pageSize,
      },
    })
    return {
      items: page.items.map(mapOrderSummary) as OrderSummary[],
      total: page.total,
      page: page.page,
      pageSize: page.pageSize,
    }
  },

  async get(orderId: string) {
    const dto = await apiRequest<BackendOrderDetail>(`/api/v1/orders/${orderId}`)
    return mapOrderDetail(dto)
  },

  async getFilterOptions(): Promise<OrderFilterOptions> {
    const [shippers, sellers] = await Promise.all([
      apiRequest<DeliveryPerson[]>('/api/v1/delivery-persons'),
      apiRequest<PageResult<{ id: string; fullName: string }>>('/api/v1/users', { query: { page: 1, pageSize: 100 } })
        .then((p) => p.items.map((u): StaffRef => ({ id: u.id, fullName: u.fullName })))
        .catch(() => [] as StaffRef[]),
    ])
    return { sellers, shippers }
  },

  async assignShipper(orderId: string, input: AssignShipperInput) {
    const dto = await apiRequest<BackendOrderDetail>(`/api/v1/orders/${orderId}/assign-shipper`, {
      method: 'POST',
      body: { shipperId: input.shipperId },
    })
    return mapOrderDetail(dto)
  },

  async returnShell(orderId: string, quantity: number) {
    const dto = await apiRequest<BackendOrderDetail>(`/api/v1/orders/${orderId}/return-shells`, {
      method: 'POST',
      body: { quantity },
    })
    return mapOrderDetail(dto)
  },

  async cancel(orderId: string, input: CancelOrderInput) {
    const dto = await apiRequest<BackendOrderDetail>(`/api/v1/orders/${orderId}/cancel`, {
      method: 'POST',
      body: { reason: input.reason },
    })
    return mapOrderDetail(dto)
  },

  async updateDraft(orderId: string, request: CreateDraftOrderRequest) {
    const dto = await apiRequest<BackendOrderDetail>(`/api/v1/orders/${orderId}`, {
      method: 'PUT',
      body: request,
    })
    return mapOrderDetail(dto)
  },

  async confirmOrder(orderId: string, input: ConfirmOrderInput, viewer: OrderViewer) {
    const current = await liveOrderRecordsService.get(orderId, viewer)
    const body = buildConfirmOrderPayload(current, input)
    const res = await apiRequest<{ order: BackendOrderDetail; supplement: BackendOrderDetail | null }>(
      `/api/v1/orders/${orderId}/confirm`,
      { method: 'POST', body },
    )
    return {
      order: mapOrderDetail(res.order),
      supplement: res.supplement ? mapOrderDetail(res.supplement) : null,
    }
  },

  async confirmShell(_orderId: string, _input: ConfirmShellInput): Promise<OrderDetail> {
    throw new ApiError({ status: 400, code: 'USE_ONE_STEP_CONFIRM', message: 'Sử dụng thao tác Xác nhận đơn 1 bước.' })
  },

  async confirmPayment(_orderId: string, _input: ConfirmPaymentInput): Promise<OrderDetail> {
    throw new ApiError({ status: 400, code: 'USE_ONE_STEP_CONFIRM', message: 'Sử dụng thao tác Xác nhận đơn 1 bước.' })
  },

  async confirmStorePayout(_orderId: string): Promise<OrderDetail> {
    throw new ApiError({ status: 400, code: 'USE_ONE_STEP_CONFIRM', message: 'Sử dụng thao tác Xác nhận đơn 1 bước.' })
  },

  async complete(_orderId: string): Promise<OrderDetail> {
    throw new ApiError({ status: 400, code: 'USE_ONE_STEP_CONFIRM', message: 'Sử dụng thao tác Xác nhận đơn 1 bước.' })
  },
}

export const orderRecordsService = selectAdapter<OrderRecordsService>({
  mock: mockOrderService,
  live: liveOrderRecordsService,
})
