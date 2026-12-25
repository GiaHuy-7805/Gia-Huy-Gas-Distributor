import type { OrderDraftState } from '../hooks/orderDraftReducer'
import type { CreateDraftOrderRequest } from '../types'

/**
 * Dựng yêu cầu tạo đơn nháp. CỐ Ý không gửi đơn giá, thành tiền, tổng tiền, người giao, hình thức thanh toán,
 * số tiền thu hay tình huống vỏ: backend tự áp giá (BR-08), chụp giá vào dòng đơn (BR-09) và tính tiền (BR-21).
 */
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
