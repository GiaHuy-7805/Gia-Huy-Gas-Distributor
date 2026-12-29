import { getVietnamDateKey } from '../../../shared/utils/format'
import type {
  AttendanceStatus,
  MonthlyPayrollResponse,
  ShortageCategory,
  ShortageResolution,
} from '../services/payrollService'

export const SHORTAGE_CATEGORY_LABELS: Record<ShortageCategory, string> = {
  CASH_LOSS: 'Thiếu / mất tiền giao hàng',
  SHELL_LOSS: 'Mất / đền vỏ bình',
  OTHER: 'Khấu trừ khác',
}

export const SHORTAGE_RESOLUTION_LABELS: Record<ShortageResolution, string> = {
  REPAID_SAME_DAY: 'Bù ngay trong ngày',
  DEDUCT_SALARY: 'Trừ vào lương tháng',
  INSTALLMENT: 'Trừ dần nhiều tháng',
}

export type FloatingNotice = {
  id: number
  tone: 'success' | 'error'
  title: string
  text: string
  isRuleAlert?: boolean
}

export type DailyDraftRow = {
  status: AttendanceStatus
  overtimeHours: number
  note: string
}

export type PayrollActionRunner = (
  fn: () => Promise<void>,
  successTitle: string,
  successText: string,
) => Promise<void>

export function currentMonthKey(): string {
  return getVietnamDateKey().slice(0, 7)
}

export function shiftMonth(monthKey: string, delta: number): string {
  const [y, m] = monthKey.split('-').map(Number)
  const d = new Date(y, (m || 1) - 1 + delta, 1)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

export function formatMonthVi(monthKey: string): string {
  const [y, m] = monthKey.split('-')
  return `Tháng ${Number(m)} / ${y}`
}

export function shiftDate(dateKey: string, deltaDays: number): string {
  const [y, m, d] = dateKey.split('-').map(Number)
  const dt = new Date(y, (m || 1) - 1, (d || 1) + deltaDays)
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`
}

export function exportPayrollCsv(data: MonthlyPayrollResponse): void {
  const headers = [
    'STT', 'Nhân viên', 'SĐT', 'Lương cơ bản', 'Ngày công', 'Giờ tăng ca', 'Tiền tăng ca',
    'Nghỉ có lương', 'Đơn hoàn thành', 'Doanh thu giao', 'Xếp hạng', 'Phụ cấp',
    'Tổng thưởng', 'Đã ứng', 'Khấu trừ / Phạt', 'Thực lĩnh', 'Trạng thái',
  ]
  const lines = [
    headers.join(','),
    ...data.rows.map((r, idx) =>
      [
        idx + 1,
        `"${r.fullName.replace(/"/g, '""')}"`,
        `"${r.phone ?? ''}"`,
        r.baseSalary,
        r.workedDays,
        r.overtimeHours,
        r.overtimePay,
        r.paidLeaveDays,
        r.completedOrders,
        r.deliveredRevenue,
        r.performanceRank ? `Top ${r.performanceRank}` : '',
        r.allowance,
        r.totalBonus,
        r.totalAdvance,
        r.shortageDeduction,
        r.netSalary,
        r.status === 'FINALIZED' ? 'Đã duyệt' : 'Nháp',
      ].join(','),
    ),
  ]
  const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `bang-luong-gia-huy-gas_${data.month}.csv`
  a.click()
  URL.revokeObjectURL(url)
}
