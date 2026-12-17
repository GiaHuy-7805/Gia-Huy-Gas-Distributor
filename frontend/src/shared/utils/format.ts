/** Định dạng hiển thị theo chuẩn Việt Nam. Tiền do backend tính; ở đây chỉ hiển thị. */
const VIETNAM_TIME_ZONE = 'Asia/Ho_Chi_Minh'
const EMPTY = '—'

const vndNumber = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 0 })

/** `1234000` → `1.234.000đ`. VND là số nguyên, không có phần lẻ. */
export function formatVnd(amount: number | null | undefined): string {
  if (amount === null || amount === undefined || !Number.isFinite(amount)) return EMPTY
  return `${vndNumber.format(Math.round(amount) || 0)}đ`
}

/** Số lượng (bình, kg, bao...) theo dấu phân cách hàng nghìn Việt Nam. */
export function formatQuantity(quantity: number | null | undefined): string {
  if (quantity === null || quantity === undefined || !Number.isFinite(quantity)) return EMPTY
  return vndNumber.format(quantity)
}

type DateInput = Date | string | number | null | undefined

function toDate(value: DateInput): Date | null {
  if (value === null || value === undefined || value === '') return null
  const date = value instanceof Date ? value : new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

const dateTimeParts = new Intl.DateTimeFormat('vi-VN', {
  timeZone: VIETNAM_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})

function readParts(date: Date): Record<string, string> {
  const parts: Record<string, string> = {}
  for (const part of dateTimeParts.formatToParts(date)) parts[part.type] = part.value
  return parts
}

/** Backend lưu UTC; luôn hiển thị theo giờ Việt Nam. `dd/MM/yyyy`. */
export function formatDate(value: DateInput): string {
  const date = toDate(value)
  if (!date) return EMPTY
  const p = readParts(date)
  return `${p.day}/${p.month}/${p.year}`
}

/** `dd/MM/yyyy HH:mm` theo giờ Việt Nam. */
export function formatDateTime(value: DateInput): string {
  const date = toDate(value)
  if (!date) return EMPTY
  const p = readParts(date)
  return `${p.day}/${p.month}/${p.year} ${p.hour}:${p.minute}`
}

const percentNumber = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 })

/** `5.04` → `5%`, `-2.5` → `2,5%`. Giá trị là phần trăm (không phải tỉ lệ); dấu do giao diện tự thể hiện. */
export function formatPercent(percent: number | null | undefined): string {
  if (percent === null || percent === undefined || !Number.isFinite(percent)) return EMPTY
  return `${percentNumber.format(Math.abs(percent))}%`
}

/** `HH:mm` theo giờ Việt Nam. */
export function formatTime(value: DateInput): string {
  const date = toDate(value)
  if (!date) return EMPTY
  const p = readParts(date)
  return `${p.hour}:${p.minute}`
}

/**
 * Các helper ngày giờ theo múi giờ Việt Nam.
 * Khôi phục tương thích với các module đã triển khai trước Dashboard.
 */

const vietnamDateKeyFormat = new Intl.DateTimeFormat('en-CA', {
  timeZone: VIETNAM_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

/** Ngày hiện tại theo giờ Việt Nam: yyyy-MM-dd */
export function getVietnamDateKey(value: Date = new Date()): string {
  return vietnamDateKeyFormat.format(value)
}

/** Cộng/trừ ngày yyyy-MM-dd bằng UTC để tránh sai lệch múi giờ. */
export function shiftDateKey(dateKey: string, days: number): string {
  const date = new Date(`${dateKey}T00:00:00Z`)

  if (!Number.isFinite(date.getTime())) {
    throw new RangeError(`Invalid date key: ${dateKey}`)
  }

  date.setUTCDate(date.getUTCDate() + days)

  return date.toISOString().slice(0, 10)
}

/** Hiển thị yyyy-MM-dd thành dd/MM/yyyy. */
export function formatDateKey(
  dateKey: string | null | undefined
): string {
  if (!dateKey) return EMPTY

  const [year, month, day] = dateKey.split('-')

  return year && month && day
    ? `${day}/${month}/${year}`
    : EMPTY
}

/** Định dạng số điện thoại Việt Nam. */
export function formatPhone(
  phone: string | null | undefined
): string {
  if (!phone) return EMPTY

  const digits = phone.replace(/\D/g, '')

  if (digits.length === 10) {
    return `${digits.slice(0, 4)} ${digits.slice(4, 7)} ${digits.slice(7)}`
  }

  if (digits.length === 11) {
    return `${digits.slice(0, 4)} ${digits.slice(4, 8)} ${digits.slice(8)}`
  }

  return phone
}

/** Chuyển Date/string/number về yyyy-MM-dd theo giờ Việt Nam. */
export function toVietnamDateKey(
  value: DateInput
): string | null {
  const date = toDate(value)

  return date ? getVietnamDateKey(date) : null
}

/** Các alias tương thích với module cũ. */
export const todayIsoDate = (): string => getVietnamDateKey()

export const todayIso = todayIsoDate
