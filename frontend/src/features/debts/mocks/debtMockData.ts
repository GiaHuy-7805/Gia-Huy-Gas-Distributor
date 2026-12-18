import { todayIsoDate } from '../../../shared/utils/date'
import type { PaymentMethod, ReceivableStatus } from '../types'

/**
 * Công nợ KHÔNG còn dữ liệu mẫu riêng: mọi khoản nợ được dẫn xuất từ đơn hàng trong kho chuẩn `getOrderStore()`
 * (xem `services/receivableReadModel.ts`). File này chỉ còn danh mục hình thức thu và hàm tính tình trạng.
 */

/** Chỉ có tiền mặt trong quy trình hiện tại; chuyển khoản để giai đoạn sau, không hiện như một lựa chọn thu mới. */
export const MOCK_PAYMENT_METHODS: readonly PaymentMethod[] = [{ code: 'TIEN_MAT', name: 'Tiền mặt' }]

export function deriveStatus(remaining: number, dueDate: string, now: string = todayIsoDate()): ReceivableStatus {
  if (remaining <= 0) return 'DA_THANH_TOAN'
  if (dueDate < now) return 'QUA_HAN'
  if (dueDate === now) return 'DEN_HAN'
  return 'CHUA_DEN_HAN'
}
