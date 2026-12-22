import { addDaysIso } from '../../../shared/utils/date'
import { toVietnamDateKey } from '../../../shared/utils/format'
import type { Customer, OrderDetail } from '../types'

/** ĐIỂM MỞ RỘNG cho Task 06-D: hộp Xác nhận chỉ gọi hai hàm này. */
export const DEFAULT_DEBT_DAYS = 30

export interface DebtTerms {
  mode: 'PER_ORDER'
  /** `yyyy-MM-dd` giờ Việt Nam. */
  suggestedDueDate: string
}

export function resolveDebtTerms(_customer: Customer | null, _order: OrderDetail, now: Date): DebtTerms {
  return { mode: 'PER_ORDER', suggestedDueDate: addDaysIso(toVietnamDateKey(now.getTime()) ?? '', DEFAULT_DEBT_DAYS) }
}

export function getDebtWarnings(_customer: Customer | null, _order: OrderDetail): readonly string[] {
  return []
}
