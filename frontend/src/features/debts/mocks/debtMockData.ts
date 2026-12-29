import { todayIsoDate } from '../../../shared/utils/date'
import type { PaymentMethod, ReceivableStatus } from '../types'

export const MOCK_PAYMENT_METHODS: readonly PaymentMethod[] = [{ code: 'TIEN_MAT', name: 'Tiền mặt' }]

export function deriveStatus(remaining: number, dueDate: string, now: string = todayIsoDate()): ReceivableStatus {
  if (remaining <= 0) return 'DA_THANH_TOAN'
  if (dueDate < now) return 'QUA_HAN'
  if (dueDate === now) return 'DEN_HAN'
  return 'CHUA_DEN_HAN'
}
