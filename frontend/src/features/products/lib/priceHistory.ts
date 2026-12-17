import type { PriceEntry, PriceEntryState } from '../types'

/** Mức giá đang áp dụng hôm nay: mức có ngày bắt đầu lớn nhất mà vẫn ≤ hôm nay (BR-25). */
export function getCurrentPrice(history: readonly PriceEntry[], todayKey: string): PriceEntry | null {
  let current: PriceEntry | null = null
  for (const entry of history) {
    if (entry.validFrom <= todayKey && (current === null || entry.validFrom > current.validFrom)) current = entry
  }
  return current
}

/** Mức giá đã lên lịch gần nhất trong tương lai. */
export function getNextPrice(history: readonly PriceEntry[], todayKey: string): PriceEntry | null {
  let next: PriceEntry | null = null
  for (const entry of history) {
    if (entry.validFrom > todayKey && (next === null || entry.validFrom < next.validFrom)) next = entry
  }
  return next
}

export interface PriceEntryView extends PriceEntry {
  state: PriceEntryState
}

/** Lịch sử giá mới nhất trước, mỗi mức gắn trạng thái: đang áp dụng, đã lên lịch, đã hết hiệu lực. */
export function describePriceHistory(history: readonly PriceEntry[], todayKey: string): PriceEntryView[] {
  const current = getCurrentPrice(history, todayKey)
  return [...history]
    .sort((a, b) => (a.validFrom < b.validFrom ? 1 : a.validFrom > b.validFrom ? -1 : 0))
    .map((entry) => ({
      ...entry,
      state: entry.validFrom > todayKey ? 'SCHEDULED' : entry.id === current?.id ? 'CURRENT' : 'EXPIRED',
    }))
}

export const MAX_PRICE = 1_000_000_000

export interface PriceValidationErrors {
  price?: string
  validFrom?: string
}

/**
 * Kiểm tra mức giá mới (BR-25): đặt giá kèm ngày bắt đầu, giá cũ giữ nguyên trong lịch sử.
 * Không cho đặt ngày trong quá khứ (sẽ làm sai lệch lịch sử) và không trùng ngày bắt đầu đã có
 * (sẽ phải ghi đè một mức đã tồn tại).
 */
export function validateNewPrice(
  input: { price: number; validFrom: string },
  history: readonly PriceEntry[],
  todayKey: string,
): PriceValidationErrors {
  const errors: PriceValidationErrors = {}
  if (!Number.isInteger(input.price) || input.price <= 0) errors.price = 'Nhập giá là số nguyên VND lớn hơn 0.'
  else if (input.price > MAX_PRICE) errors.price = 'Giá vượt mức cho phép.'

  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.validFrom)) errors.validFrom = 'Chọn ngày bắt đầu áp dụng.'
  else if (input.validFrom < todayKey) errors.validFrom = 'Ngày bắt đầu không được ở quá khứ.'
  else if (history.some((entry) => entry.validFrom === input.validFrom)) {
    errors.validFrom = 'Đã có một mức giá bắt đầu từ ngày này. Chọn ngày khác.'
  }
  return errors
}
