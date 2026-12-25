import { addDaysIso } from '../../../shared/utils/date'
import { formatVnd, toVietnamDateKey } from '../../../shared/utils/format'
import { getOrderStore } from '../mocks/orderStore'
import type { Customer, OrderDetail } from '../types'

/** Hạn nợ mặc định cho chế độ TUNG_DON (gợi ý sẵn, quản lý sửa được). */
export const DEFAULT_DEBT_DAYS = 30
/** Hạn mức nợ chung mặc định (VND). */
export const DEFAULT_GLOBAL_DEBT_LIMIT = 1_000_000

/** Trả ngày cuối tháng dương lịch (`yyyy-MM-dd`) của ngày đầu vào. */
export function endOfMonthKey(dateKey: string): string {
  const [y, m] = dateKey.split('-').map(Number)
  if (!y || !m) return dateKey
  const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate()
  return `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`
}

export interface DebtTerms {
  mode: 'PER_ORDER' | 'MONTHLY_CYCLE'
  /** `yyyy-MM-dd` giờ Việt Nam. */
  suggestedDueDate: string
  /** `true` với chế độ THEO_KY: hạn tự động là ngày cuối tháng, không chọn ngày. */
  locked: boolean
}

export function resolveDebtTerms(customer: Customer | null, _order: OrderDetail, now: Date): DebtTerms {
  const today = toVietnamDateKey(now.getTime()) ?? ''
  if (customer && customer.group !== 'VANG_LAI' && customer.debtMode === 'THEO_KY') {
    return { mode: 'MONTHLY_CYCLE', suggestedDueDate: endOfMonthKey(today), locked: true }
  }
  return { mode: 'PER_ORDER', suggestedDueDate: addDaysIso(today, DEFAULT_DEBT_DAYS), locked: false }
}

/**
 * Cảnh báo công nợ (chỉ cảnh báo, không chặn xác nhận — trừ VANG_LAI bị chặn riêng):
 * 1. Vượt hạn mức nợ chung (mặc định 1.000.000đ).
 * 2. Vượt ngưỡng số đơn nợ đồng thời (`concurrentDebtThreshold`, bắt đầu 1).
 * 3. Khách theo kỳ tháng còn dư nợ kỳ tháng trước.
 */
export function getDebtWarnings(
  customer: Customer | null,
  order: OrderDetail,
  newDebtAmount = 0,
): readonly string[] {
  if (!customer || customer.group === 'VANG_LAI') return []
  const store = getOrderStore()
  const warnings: string[] = []
  const globalLimit = store.config.defaultDebtLimit ?? DEFAULT_GLOBAL_DEBT_LIMIT
  const openOrders = store.orders.filter(
    (item) => item.id !== order.id && item.customer.id === customer.id && item.status !== 'HUY' && item.debtAmount > 0,
  )
  const existingDebt = openOrders.reduce((sum, item) => sum + item.debtAmount, 0)
  const projectedDebt = existingDebt + Math.max(0, newDebtAmount)
  if (projectedDebt > globalLimit) {
    warnings.push(`Tổng nợ dự kiến (${formatVnd(projectedDebt)}) vượt hạn mức chung (${formatVnd(globalLimit)}).`)
  }
  const threshold = customer.concurrentDebtThreshold ?? 1
  const projectedCount = openOrders.length + (newDebtAmount > 0 ? 1 : 0)
  if (customer.debtMode !== 'THEO_KY' && projectedCount > threshold) {
    warnings.push(`Khách có ${projectedCount} đơn nợ đồng thời, vượt ngưỡng hiện tại (${threshold}).`)
  }
  if (customer.debtMode === 'THEO_KY') {
    const currentMonth = (toVietnamDateKey(order.createdAt) ?? '').slice(0, 7)
    const hasPastCycleDebt = openOrders.some((item) => (toVietnamDateKey(item.createdAt) ?? '').slice(0, 7) < currentMonth)
    if (hasPastCycleDebt) {
      warnings.push('Kỳ công nợ tháng trước của khách vẫn chưa thanh toán hết.')
    }
  }
  return warnings
}
