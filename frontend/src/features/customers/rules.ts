import { formatPhone } from '../../shared/utils/format'
import type {
  AgreedPrice,
  AgreedPriceMode,
  AgreedPriceState,
  CustomerGroup,
  ShellCase,
  ShellCondition,
  ShellDeclaration,
  ShellDeclarationStatus,
} from './types'

/** Bộ giới hạn nghiệp vụ dùng chung giữa form, validate và mock. */
export const MAX_COLLECTION_PERIOD_DAYS = 30 // BR-11

export const GROUP_LABELS: Record<CustomerGroup, string> = {
  LE: 'Khách lẻ (hộ gia đình)',
  QUAN: 'Khách quán (nấu bán)',
}

export const GROUP_HINTS: Record<CustomerGroup, string> = {
  LE: 'Dùng giá mặc định. Thu nợ theo kỳ, tối đa 30 ngày.',
  QUAN: 'Có thể có giá thỏa thuận theo từng sản phẩm. Thu nợ theo từng đơn.',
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

export const SHELL_CASE_HINTS: Record<Exclude<ShellCase, 'V1'>, string> = {
  V2: 'Xử lý như V2 (mượn vỏ): thu giá gas, ghi nợ 1 vỏ, ghi chú để thu lại sau (BR-05).',
  V3: 'Xử lý như V3 (mua bình mới): thu giá gas + tiền cọc vỏ. Cọc là khoản phải hoàn, không phải doanh thu (BR-05b).',
  V4: 'Xử lý như V4: nhận vỏ khách đưa, không thu cọc, không phân biệt thương hiệu. Vỏ vào kho vỏ rỗng khi hoàn thành đơn (BR-05).',
}

/**
 * Gợi ý tình huống vỏ khi lập đơn đầu tiên theo BR-05. Chỉ là gợi ý: nhân viên vẫn xác nhận
 * tình huống tại bước tạo đơn, và vỏ KHÔNG được nhập kho chỉ vì khách trả lời "có vỏ".
 */
export function suggestShellCase(declaration: Pick<ShellDeclaration, 'status' | 'condition'>): Exclude<ShellCase, 'V1'> {
  if (declaration.status === 'CO_CHUA_MANG') return 'V2'
  if (declaration.status === 'CO_MANG_THEO' && declaration.condition === 'DUNG_DUOC') return 'V4'
  return 'V3'
}

export function agreedPriceState(price: Pick<AgreedPrice, 'startDate' | 'endDate'>, today: string): AgreedPriceState {
  if (price.startDate > today) return 'CHUA_HIEU_LUC'
  if (price.endDate !== null && price.endDate < today) return 'HET_HAN'
  return 'HIEU_LUC'
}

/** Đơn giá tham khảo để hiển thị. Giá áp dụng thật khi lập đơn do backend tính (BR-08, BR-21). */
export function referenceUnitPrice(price: Pick<AgreedPrice, 'mode' | 'value' | 'defaultPrice'>): number {
  return price.mode === 'GIA_CO_DINH' ? price.value : Math.max(0, price.defaultPrice - price.value)
}

/** Hai khoảng ngày `yyyy-MM-dd` (đầu cuối đều tính, `null` = không giới hạn) có giao nhau không. */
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

/** Chuẩn hóa số điện thoại Việt Nam về dạng `0xxxxxxxxx`. Trả `null` nếu không hợp lệ. */
export function normalizePhone(raw: string): string | null {
  let digits = raw.replace(/[\s.\-()]/g, '')
  if (digits.startsWith('+84')) digits = `0${digits.slice(3)}`
  else if (/^84\d{9,10}$/.test(digits)) digits = `0${digits.slice(2)}`
  return /^0\d{9,10}$/.test(digits) ? digits : null
}

export { formatPhone }
