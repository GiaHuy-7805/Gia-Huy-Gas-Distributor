import type { OrderDraftState } from '../hooks/orderDraftReducer'
import type { OrderPreview, SubmitOrderRequest } from '../types'

interface BuildSubmitRequestInput {
  draft: OrderDraftState
  paymentMethodCode: string | null
  preview: OrderPreview
  /** Chỉ truyền khi duyệt vượt hạn mức còn hiệu lực và người duyệt là ADMIN/MANAGER. */
  creditApproval: SubmitOrderRequest['creditApproval']
}

/**
 * Dựng yêu cầu gửi backend. CỐ Ý không gửi đơn giá, thành tiền hay tổng tiền:
 * backend tự áp giá (BR-08), chụp giá vào dòng đơn (BR-09) và tính tiền (BR-21).
 * Số tiền gửi lên chỉ có khoản KHÁCH ĐÃ THU.
 */
export function buildSubmitRequest({ draft, paymentMethodCode, preview, creditApproval }: BuildSubmitRequestInput): SubmitOrderRequest {
  if (!draft.customer) throw new Error('Không thể dựng yêu cầu khi chưa chọn khách.')

  return {
    customerId: draft.customer.id,
    deliveryMode: draft.deliveryMode,
    shipperId: draft.deliveryMode === 'DELIVERY' ? draft.shipperId : null,
    lines: draft.lines.map((line) => ({
      productId: line.product.id,
      quantity: line.quantity,
      containerSituation: line.product.hasContainer ? line.situation : null,
      customerContainer: line.product.hasContainer && line.situation === 'V4' ? line.customerContainer : null,
      note: line.note.trim(),
    })),
    payment: preview.paid > 0 && paymentMethodCode ? { methodCode: paymentMethodCode, amount: preview.paid } : null,
    creditApproval,
  }
}
