const VIETNAM_TIME_ZONE = 'Asia/Ho_Chi_Minh'

const dateParts = new Intl.DateTimeFormat('en-CA', {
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
  for (const part of dateParts.formatToParts(date)) parts[part.type] = part.value
  return parts
}

export function vietnamToday(now: Date = new Date()): string {
  const p = readParts(now)
  return `${p.year}-${p.month}-${p.day}`
}

export function vietnamMinutesSinceMidnight(now: Date = new Date()): number {
  const p = readParts(now)
  return Number(p.hour) * 60 + Number(p.minute)
}

const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/

function toUtcMillis(value: string): number | null {
  const match = DATE_PATTERN.exec(value)
  if (!match) return null
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])]
  const millis = Date.UTC(year, month - 1, day)
  const check = new Date(millis)
  if (check.getUTCFullYear() !== year || check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day) return null
  return millis
}

export function isDateString(value: string | null | undefined): value is string {
  return typeof value === 'string' && toUtcMillis(value) !== null
}

export function addDays(value: string, days: number): string {
  const millis = toUtcMillis(value)
  if (millis === null) return value
  const next = new Date(millis + days * 86_400_000)
  const mm = String(next.getUTCMonth() + 1).padStart(2, '0')
  const dd = String(next.getUTCDate()).padStart(2, '0')
  return `${next.getUTCFullYear()}-${mm}-${dd}`
}

export function formatDateString(value: string): string {
  const match = DATE_PATTERN.exec(value)
  return match ? `${match[3]}/${match[2]}/${match[1]}` : value
}

const weekdayFormatter = new Intl.DateTimeFormat('vi-VN', { weekday: 'long', timeZone: 'UTC' })

export function formatWeekday(value: string): string {
  const millis = toUtcMillis(value)
  return millis === null ? '' : weekdayFormatter.format(millis)
}

export { addDays as addDaysIso, isDateString as isIsoDate, vietnamToday as todayIsoDate }
