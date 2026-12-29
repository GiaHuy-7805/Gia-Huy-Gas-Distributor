import type { OrderDraftState } from '../hooks/orderDraftReducer'
import type { CreateDraftOrderRequest } from '../types'

export function buildCreateRequest(draft: OrderDraftState): CreateDraftOrderRequest {
  if (!draft.customer) throw new Error('Không thể dựng yêu cầu khi chưa chọn khách.')
  return {
    customerId: draft.customer.id,
    deliveryMode: draft.deliveryMode,
    lines: draft.lines.map((line) => ({
      productId: line.product.id,
      quantity: line.quantity,
      ...(line.product.hasContainer ? { shellCount: line.shellCount ?? 0 } : {}),
    })),
    shipperId: draft.deliveryMode === 'DELIVERY' ? draft.shipperId || null : null,
    note: draft.note.trim(),
  }
}
