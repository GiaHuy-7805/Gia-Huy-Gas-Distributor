import { apiRequest } from '../../../shared/api/httpClient'

export type AttendanceStatus = 'FULL' | 'HALF' | 'PAID_LEAVE' | 'UNPAID_LEAVE'
export type ShortageCategory = 'CASH_LOSS' | 'SHELL_LOSS' | 'OTHER'
export type ShortageResolution = 'REPAID_SAME_DAY' | 'DEDUCT_SALARY' | 'INSTALLMENT'
export type AdjustmentKind = 'BONUS' | 'PENALTY'
export type AdjustmentStatus = 'PENDING' | 'APPROVED' | 'REJECTED'

export interface BonusSettings {
  top1Bonus: number
  top2Bonus: number
  top3Bonus: number
  minOrdersForTop: number
  kpiOrderThreshold: number
  kpiBonusPerOrder: number
  perfectAttendanceBonus: number
  maxPaidLeaveDays: number
  minWorkDaysForAdvance: number
  maxAdvancePercent: number
}

export interface AttendanceEntry {
  id: string
  deliveryPersonId: string
  workDate: string
  status: AttendanceStatus
  overtimeHours: number
  note: string | null
}

export interface AdvanceEntry {
  id: string
  deliveryPersonId: string
  payrollMonth: string
  advanceDate: string
  amount: number
  note: string | null
}

export interface ShortageEntry {
  id: string
  deliveryPersonId: string
  incidentDate: string
  payrollMonth: string
  category: ShortageCategory
  amount: number
  repaidAmount: number
  resolution: ShortageResolution
  monthlyDeduction: number
  status: 'OPEN' | 'SETTLED'
  note: string | null
}

export interface AdjustmentEntry {
  id: string
  deliveryPersonId: string
  staffName: string
  payrollMonth: string
  kind: AdjustmentKind
  amount: number
  reason: string
  status: AdjustmentStatus
  proposedByName: string
  createdAt: string
}

export interface LeaveSlot {
  id: string
  workDate: string
  deliveryPersonId: string
  fullName: string
  status: 'PAID_LEAVE' | 'UNPAID_LEAVE'
  note: string | null
}

export interface StaffPayrollRow {
  deliveryPersonId: string
  fullName: string
  phone: string | null
  active: boolean
  baseSalary: number
  standardWorkDays: number
  fuelAllowance: number
  workedDays: number
  overtimeHours: number
  overtimePay: number
  fullDays: number
  halfDays: number
  paidLeaveDays: number
  unpaidLeaveDays: number
  completedOrders: number
  deliveredRevenue: number
  performanceRank: number | null
  earnedBaseSalary: number
  allowance: number
  rankBonus: number
  kpiBonus: number
  attendanceBonus: number
  extraBonus: number
  totalBonus: number
  penaltyTotal: number
  totalAdvance: number
  advanceEligible: boolean
  maxAllowedAdvance: number
  shortageDeduction: number
  openShortageBalance: number
  grossSalary: number
  netSalary: number
  status: 'DRAFT' | 'FINALIZED'
  note: string | null
  attendance: AttendanceEntry[]
  advances: AdvanceEntry[]
  shortages: ShortageEntry[]
  adjustments: AdjustmentEntry[]
}

export interface MonthlyPayrollResponse {
  month: string
  daysInMonth: number
  payrollInitialized: boolean
  pendingAdjustmentCount: number
  settings: BonusSettings
  summary: {
    staffCount: number
    totalGross: number
    totalBonus: number
    totalAdvance: number
    totalShortage: number
    totalNet: number
  }
  leaveCalendar: LeaveSlot[]
  rows: StaffPayrollRow[]
}

export interface UpsertAttendancePayload {
  deliveryPersonId: string
  workDate: string
  status: AttendanceStatus
  overtimeHours?: number
  note?: string
}

export const payrollService = {
  getMonthly: (month?: string) =>
    apiRequest<MonthlyPayrollResponse>('/api/v1/payroll', { query: { month: month || undefined } }),

  getTodayLeaves: () => apiRequest<LeaveSlot[]>('/api/v1/payroll/today-leaves'),

  initializeMonth: (month: string) =>
    apiRequest<{ created: number }>('/api/v1/payroll/initialize', { method: 'POST', query: { month } }),

  approveAll: (month: string) =>
    apiRequest<{ approved: number }>('/api/v1/payroll/approve-all', { method: 'POST', query: { month } }),

  upsertAttendance: (payload: UpsertAttendancePayload) =>
    apiRequest<AttendanceEntry>('/api/v1/payroll/attendance', { method: 'POST', body: payload }),

  deleteAttendance: (deliveryPersonId: string, workDate: string) =>
    apiRequest<{ ok: boolean }>('/api/v1/payroll/attendance', {
      method: 'DELETE',
      query: { deliveryPersonId, workDate },
    }),

  batchAttendance: (entries: UpsertAttendancePayload[]) =>
    apiRequest<{ saved: number }>('/api/v1/payroll/attendance/batch', { method: 'POST', body: { entries } }),

  markAllFull: (date?: string) =>
    apiRequest<{ inserted: number }>('/api/v1/payroll/attendance/mark-all-full', {
      method: 'POST',
      query: { date: date || undefined },
    }),

  createAdjustment: (payload: {
    deliveryPersonId: string
    payrollMonth: string
    kind: AdjustmentKind
    amount: number
    reason: string
  }) => apiRequest<AdjustmentEntry>('/api/v1/payroll/adjustments', { method: 'POST', body: payload }),

  reviewAdjustment: (id: string, approve: boolean) =>
    apiRequest<{ ok: boolean }>(`/api/v1/payroll/adjustments/${id}/review`, {
      method: 'POST',
      body: { approve },
    }),

  createAdvance: (payload: {
    deliveryPersonId: string
    payrollMonth: string
    advanceDate: string
    amount: number
    note?: string
  }) => apiRequest<AdvanceEntry>('/api/v1/payroll/advances', { method: 'POST', body: payload }),

  createShortage: (payload: {
    deliveryPersonId: string
    incidentDate: string
    category: ShortageCategory
    amount: number
    resolution: ShortageResolution
    monthlyDeduction?: number
    note?: string
  }) => apiRequest<ShortageEntry>('/api/v1/payroll/shortages', { method: 'POST', body: payload }),

  repayShortage: (id: string, amount: number) =>
    apiRequest<{ ok: boolean }>(`/api/v1/payroll/shortages/${id}/repay`, { method: 'POST', body: { amount } }),

  updateStaffSalary: (
    deliveryPersonId: string,
    payload: {
      baseSalary: number
      standardWorkDays: number
      fuelAllowance: number
      payrollMonth: string
      extraBonus?: number
      note?: string
    },
  ) => apiRequest<{ ok: boolean }>(`/api/v1/payroll/staff/${deliveryPersonId}`, { method: 'PUT', body: payload }),

  updateSettings: (payload: BonusSettings) =>
    apiRequest<BonusSettings>('/api/v1/payroll/settings', { method: 'PUT', body: payload }),

  finalizeStaffMonth: (deliveryPersonId: string, month: string) =>
    apiRequest<{ ok: boolean }>(`/api/v1/payroll/staff/${deliveryPersonId}/finalize`, {
      method: 'POST',
      query: { month },
    }),
}
