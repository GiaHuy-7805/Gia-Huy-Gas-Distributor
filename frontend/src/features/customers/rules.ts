import { formatPhone } from '../../shared/utils/format'
import type {
  AgreedPrice,
  AgreedPriceMode,
  AgreedPriceState,
  CustomerGroup,
  ShellCondition,
  ShellDeclarationStatus,
} from './types'

export const MAX_COLLECTION_PERIOD_DAYS = 30

export const GROUP_LABELS: Record<CustomerGroup, string> = {
  LE: 'Khách lẻ (hộ gia đình)',
  QUAN: 'Khách quán (nấu bán)',
  VANG_LAI: 'Khách vãng lai',
}

export const GROUP_HINTS: Record<CustomerGroup, string> = {
  LE: 'Dùng giá mặc định. Mặc định nợ từng đơn (ADMIN có thể bật kỳ tháng).',
  QUAN: 'Có thể có giá thỏa thuận theo sản phẩm. Mặc định nợ từng đơn (ADMIN có thể bật kỳ tháng).',
  VANG_LAI: 'Không được nợ tiền và không được nợ vỏ.',
}

export const SHELL_STATUS_LABELS: Record<ShellDeclarationStatus, string> = {
  KHONG_CO: 'Chưa có vỏ',
  CO_MANG_THEO: 'Có vỏ, mang theo',
  CO_CHUA_MANG: 'Có vỏ, chưa mang theo',
}

export const SHELL_CONDITION_LABELS: Record<ShellCondition, string> = {
  DUNG_DUOC: 'Còn dùng được',
  KHONG_DAT: 'Hỏng, rỉ hoặc hết hạn kiểm định',
}

export const PRICE_MODE_LABELS: Record<AgreedPriceMode, string> = {
  GIA_CO_DINH: 'Giá cố định',
  GIAM_THEO_DON_VI: 'Giảm trên mỗi đơn vị',
}

export const PRICE_STATE_LABELS: Record<AgreedPriceState, string> = {
  HIEU_LUC: 'Đang hiệu lực',
  CHUA_HIEU_LUC: 'Chưa hiệu lực',
  HET_HAN: 'Đã hết hạn',
}

export function agreedPriceState(price: Pick<AgreedPrice, 'startDate' | 'endDate'>, today: string): AgreedPriceState {
  if (price.startDate > today) return 'CHUA_HIEU_LUC'
  if (price.endDate !== null && price.endDate < today) return 'HET_HAN'
  return 'HIEU_LUC'
}

export function referenceUnitPrice(price: Pick<AgreedPrice, 'mode' | 'value' | 'defaultPrice'>): number {
  return price.mode === 'GIA_CO_DINH' ? price.value : Math.max(0, price.defaultPrice - price.value)
}

export function dateRangesOverlap(
  a: { startDate: string; endDate: string | null },
  b: { startDate: string; endDate: string | null },
): boolean {
  const aEndsBeforeBStarts = a.endDate !== null && a.endDate < b.startDate
  const bEndsBeforeAStarts = b.endDate !== null && b.endDate < a.startDate
  return !aEndsBeforeBStarts && !bEndsBeforeAStarts
}

export function isOverdue(dueDate: string, today: string): boolean {
  return dueDate < today
}

export function normalizePhone(raw: string): string | null {
  let digits = raw.replace(/[\s.\-()]/g, '')
  if (digits.startsWith('+84')) digits = `0${digits.slice(3)}`
  else if (/^84\d{9,10}$/.test(digits)) digits = `0${digits.slice(2)}`
  return /^0\d{9,10}$/.test(digits) ? digits : null
}

export { formatPhone }
