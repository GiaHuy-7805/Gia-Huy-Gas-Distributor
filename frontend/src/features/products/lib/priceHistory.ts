import type { PriceEntry, PriceEntryState } from '../types'

export function getCurrentPrice(history: readonly PriceEntry[], todayKey: string): PriceEntry | null {
  let current: PriceEntry | null = null
  for (const entry of history) {
    if (entry.validFrom <= todayKey && (current === null || entry.validFrom > current.validFrom)) current = entry
  }
  return current
}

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
