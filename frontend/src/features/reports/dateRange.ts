import { addDaysIso, isIsoDate, todayIsoDate } from '../../shared/utils/date'
import type { DateRange, Granularity } from './types'

export const MAX_RANGE_DAYS = 366

export function daysBetween(from: string, to: string): number {
  const [fy, fm, fd] = from.split('-').map(Number)
  const [ty, tm, td] = to.split('-').map(Number)
  return Math.round((Date.UTC(ty, tm - 1, td) - Date.UTC(fy, fm - 1, fd)) / 86_400_000)
}

export function rangeLengthDays(range: DateRange): number {
  return daysBetween(range.from, range.to) + 1
}

/** Kỳ trước = khoảng ngày liền kề phía trước, dài bằng kỳ đang chọn (BR-23). */
export function previousRange(range: DateRange): DateRange {
  const length = rangeLengthDays(range)
  return { from: addDaysIso(range.from, -length), to: addDaysIso(range.from, -1) }
}

export function validateRange(range: DateRange): string | null {
  if (!isIsoDate(range.from) || !isIsoDate(range.to)) return 'Chọn đủ ngày bắt đầu và kết thúc.'
  if (range.to < range.from) return 'Ngày kết thúc phải từ ngày bắt đầu trở đi.'
  if (rangeLengthDays(range) > MAX_RANGE_DAYS) return `Khoảng thời gian tối đa ${MAX_RANGE_DAYS} ngày.`
  return null
}

export function defaultRange(today: string = todayIsoDate()): DateRange {
  return { from: addDaysIso(today, -29), to: today }
}

export interface RangePreset {
  id: string
  label: string
  range: (today: string) => DateRange
}

function monthStart(isoDate: string): string {
  return `${isoDate.slice(0, 8)}01`
}

function monthEnd(isoDate: string): string {
  const [year, month] = isoDate.split('-').map(Number)
  return addDaysIso(`${month === 12 ? year + 1 : year}-${String(month === 12 ? 1 : month + 1).padStart(2, '0')}-01`, -1)
}

export const RANGE_PRESETS: readonly RangePreset[] = [
  { id: 'today', label: 'Hôm nay', range: (today) => ({ from: today, to: today }) },
  { id: '7d', label: '7 ngày', range: (today) => ({ from: addDaysIso(today, -6), to: today }) },
  { id: '30d', label: '30 ngày', range: (today) => ({ from: addDaysIso(today, -29), to: today }) },
  { id: 'month', label: 'Tháng này', range: (today) => ({ from: monthStart(today), to: today }) },
  {
    id: 'last-month',
    label: 'Tháng trước',
    range: (today) => {
      const lastDay = addDaysIso(monthStart(today), -1)
      return { from: monthStart(lastDay), to: monthEnd(lastDay) }
    },
  },
]

export const GRANULARITY_LABELS: Record<Granularity, string> = {
  DAY: 'Theo ngày',
  WEEK: 'Theo tuần',
  MONTH: 'Theo tháng',
}

/** Thứ Hai đầu tuần (0 = Chủ nhật trong JS). */
export function weekStart(isoDate: string): string {
  const [year, month, day] = isoDate.split('-').map(Number)
  const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay()
  return addDaysIso(isoDate, -((weekday + 6) % 7))
}

export { monthEnd, monthStart }

const ddmm = (isoDate: string) => `${isoDate.slice(8, 10)}/${isoDate.slice(5, 7)}`

/** Chia khoảng ngày thành các nhóm ngày/tuần/tháng, nhóm đầu và cuối được cắt theo khoảng chọn. */
export function buildBuckets(range: DateRange, granularity: Granularity): { key: string; label: string; from: string; to: string }[] {
  const buckets: { key: string; label: string; from: string; to: string }[] = []
  let cursor = range.from
  while (cursor <= range.to) {
    let end: string
    let label: string
    if (granularity === 'DAY') {
      end = cursor
      label = ddmm(cursor)
    } else if (granularity === 'WEEK') {
      end = addDaysIso(weekStart(cursor), 6)
      label = ''
    } else {
      end = monthEnd(cursor)
      label = `${cursor.slice(5, 7)}/${cursor.slice(0, 4)}`
    }
    if (end > range.to) end = range.to
    if (granularity === 'WEEK') label = cursor === end ? ddmm(cursor) : `${ddmm(cursor)}–${ddmm(end)}`
    buckets.push({ key: `${cursor}_${end}`, label, from: cursor, to: end })
    cursor = addDaysIso(end, 1)
  }
  return buckets
}
