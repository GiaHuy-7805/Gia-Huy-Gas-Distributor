/**
 * Ngày theo giờ Việt Nam (UTC+7, không có giờ mùa hè). Ngày được biểu diễn bằng khóa `yyyy-MM-dd`
 * để so sánh/cộng trừ ngày không phụ thuộc múi giờ của trình duyệt.
 */
export type DateKey = string

const VN_OFFSET_MS = 7 * 60 * 60 * 1000
const DAY_MS = 24 * 60 * 60 * 1000

function shifted(value: Date | string | number): Date {
  return new Date(new Date(value).getTime() + VN_OFFSET_MS)
}

export function toDateKey(value: Date | string | number): DateKey {
  return shifted(value).toISOString().slice(0, 10)
}

/** Số phút đã qua kể từ 00:00 giờ Việt Nam (0–1439). */
export function minuteOfDay(value: Date | string | number): number {
  const date = shifted(value)
  return date.getUTCHours() * 60 + date.getUTCMinutes()
}

function parts(key: DateKey): [number, number, number] {
  const [y = 1970, m = 1, d = 1] = key.split('-').map(Number)
  return [y, m, d]
}

function toKey(utcMs: number): DateKey {
  return new Date(utcMs).toISOString().slice(0, 10)
}

export function addDays(key: DateKey, days: number): DateKey {
  const [y, m, d] = parts(key)
  return toKey(Date.UTC(y, m - 1, d + days))
}

/** Số ngày từ `b` đến `a` (a − b). */
export function diffDays(a: DateKey, b: DateKey): number {
  const [ay, am, ad] = parts(a)
  const [by, bm, bd] = parts(b)
  return Math.round((Date.UTC(ay, am - 1, ad) - Date.UTC(by, bm - 1, bd)) / DAY_MS)
}

/** 0 = Chủ nhật … 6 = Thứ bảy. */
export function dayOfWeek(key: DateKey): number {
  const [y, m, d] = parts(key)
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay()
}

/** Thứ hai đầu tuần (tuần Việt Nam bắt đầu từ thứ hai). */
export function startOfWeek(key: DateKey): DateKey {
  return addDays(key, -((dayOfWeek(key) + 6) % 7))
}

export function startOfMonth(key: DateKey): DateKey {
  const [y, m] = parts(key)
  return toKey(Date.UTC(y, m - 1, 1))
}

export function addMonths(key: DateKey, months: number): DateKey {
  const [y, m] = parts(key)
  return toKey(Date.UTC(y, m - 1 + months, 1))
}

export function daysInMonth(key: DateKey): number {
  const [y, m] = parts(key)
  return new Date(Date.UTC(y, m, 0)).getUTCDate()
}

export function formatShortDate(key: DateKey): string {
  const [, m, d] = parts(key)
  return `${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}`
}

export function formatMonthLabel(key: DateKey): string {
  const [y, m] = parts(key)
  return `${String(m).padStart(2, '0')}/${y}`
}

const WEEKDAY_LABELS = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'] as const
export function weekdayLabel(key: DateKey): string {
  return WEEKDAY_LABELS[dayOfWeek(key)] ?? ''
}

/** Nhãn hạn thanh toán so với hôm nay: `Quá 2 ngày`, `Hôm nay`, `Mai`, `Còn 3 ngày`. */
export function describeDueDate(dueDate: DateKey, today: DateKey): string {
  const days = diffDays(dueDate, today)
  if (days < 0) return `Quá ${-days} ngày`
  if (days === 0) return 'Hôm nay'
  if (days === 1) return 'Mai'
  return `Còn ${days} ngày`
}
