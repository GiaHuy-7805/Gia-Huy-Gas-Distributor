import { LeftOutlined, RightOutlined } from '@ant-design/icons'
import { Button as AntButton, DatePicker, Space } from 'antd'
import dayjs from 'dayjs'
import {
  AlertCircle,
  CheckCircle2,
  Coins,
  Download,
  FilePlus2,
  Settings2,
  TrendingDown,
  Trophy,
  Wallet,
  X,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { getErrorMessage } from '../../../shared/api/errors'
import { PageHeader } from '../../../shared/components/PageHeader'
import { ErrorState, LoadingBlock } from '../../../shared/components/StateBlocks'
import {
  Button,
  Card,
  CardContent,
  cn,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '../../../shared/ui'
import { formatVnd, getVietnamDateKey } from '../../../shared/utils/format'
import { useAuth } from '../../auth/useAuth'
import { AdvancesTab, ShortagesTab } from '../components/AdvancesShortagesTabs'
import { AttendanceTab } from '../components/AttendanceTab'
import { LeaveCalendarTab } from '../components/LeaveCalendarTab'
import { PayrollDialogs } from '../components/PayrollDialogs'
import { PayrollSummaryTab } from '../components/PayrollSummaryTab'
import {
  currentMonthKey,
  exportPayrollCsv,
  formatMonthVi,
  shiftMonth,
  type DailyDraftRow,
  type FloatingNotice,
} from '../lib/payrollHelpers'
import {
  payrollService,
  type AdjustmentKind,
  type BonusSettings,
  type LeaveSlot,
  type MonthlyPayrollResponse,
  type ShortageCategory,
  type ShortageEntry,
  type ShortageResolution,
  type StaffPayrollRow,
} from '../services/payrollService'

export function PayrollPage() {
  const { user } = useAuth()
  const isAdmin = Boolean(user?.roles.includes('ADMIN'))
  const today = getVietnamDateKey()
  const [searchParams, setSearchParams] = useSearchParams()

  const activeTab = searchParams.get('tab') || 'summary'
  const setTab = (next: string) => {
    setSearchParams((prev) => {
      const p = new URLSearchParams(prev)
      p.set('tab', next)
      return p
    }, { replace: true })
  }

  const [month, setMonth] = useState(currentMonthKey)
  const [selectedDay, setSelectedDay] = useState(today)
  const [data, setData] = useState<MonthlyPayrollResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [toast, setToast] = useState<FloatingNotice | null>(null)
  const [rulesDialogOpen, setRulesDialogOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [dailyEdits, setDailyEdits] = useState<Record<string, DailyDraftRow>>({})

  const [calendarModalDate, setCalendarModalDate] = useState<string | null>(null)
  const [leaveStaffId, setLeaveStaffId] = useState('')
  const [leaveType, setLeaveType] = useState<'PAID_LEAVE' | 'UNPAID_LEAVE'>('PAID_LEAVE')
  const [leaveNote, setLeaveNote] = useState('')

  const [adjDialog, setAdjDialog] = useState(false)
  const [adjStaffId, setAdjStaffId] = useState('')
  const [adjKind, setAdjKind] = useState<AdjustmentKind>('BONUS')
  const [adjAmount, setAdjAmount] = useState(0)
  const [adjReason, setAdjReason] = useState('')

  const [advDialog, setAdvDialog] = useState(false)
  const [advStaffId, setAdvStaffId] = useState('')
  const [advAmount, setAdvAmount] = useState(0)
  const [advDate, setAdvDate] = useState(today)
  const [advNote, setAdvNote] = useState('')

  const [shDialog, setShDialog] = useState(false)
  const [shStaffId, setShStaffId] = useState('')
  const [shDate, setShDate] = useState(today)
  const [shCategory, setShCategory] = useState<ShortageCategory>('CASH_LOSS')
  const [shAmount, setShAmount] = useState(0)
  const [shResolution, setShResolution] = useState<ShortageResolution>('DEDUCT_SALARY')
  const [shMonthly, setShMonthly] = useState(0)
  const [shNote, setShNote] = useState('')

  const [repayTarget, setRepayTarget] = useState<(ShortageEntry & { staffName: string }) | null>(null)
  const [repayAmount, setRepayAmount] = useState(0)

  const [editStaff, setEditStaff] = useState<StaffPayrollRow | null>(null)
  const [editBaseSalary, setEditBaseSalary] = useState(7_800_000)
  const [editStdDays, setEditStdDays] = useState(26)
  const [editAllowance, setEditAllowance] = useState(500_000)
  const [editExtraBonus, setEditExtraBonus] = useState(0)
  const [editNote, setEditNote] = useState('')

  const [settingsDialog, setSettingsDialog] = useState(false)
  const [settingsForm, setSettingsForm] = useState<BonusSettings | null>(null)
  const [payslipStaff, setPayslipStaff] = useState<StaffPayrollRow | null>(null)

  const showToast = useCallback((tone: 'success' | 'error', title: string, text: string, isRuleAlert = false) => {
    setToast({ id: Date.now(), tone, title, text, isRuleAlert })
  }, [])

  useEffect(() => {
    if (!toast || toast.tone === 'error') return
    const timer = window.setTimeout(() => setToast(null), 4500)
    return () => window.clearTimeout(timer)
  }, [toast])

  const effectiveDay = selectedDay.startsWith(month)
    ? selectedDay
    : today.startsWith(month)
      ? today
      : `${month}-01`

  const applyLoadedPayroll = useCallback((res: MonthlyPayrollResponse) => {
    setData(res)
    setError(null)
    setLoading(false)
    const firstId = res.rows[0]?.deliveryPersonId ?? ''
    setLeaveStaffId((cur) => cur || firstId)
    setAdjStaffId((cur) => cur || firstId)
    setAdvStaffId((cur) => cur || firstId)
    setShStaffId((cur) => cur || firstId)
  }, [])

  const reload = useCallback(async () => {
    try {
      const res = await payrollService.getMonthly(month)
      applyLoadedPayroll(res)
    } catch (err) {
      setError(getErrorMessage(err, 'Không tải được dữ liệu bảng lương.'))
      setLoading(false)
    }
  }, [month, applyLoadedPayroll])

  useEffect(() => {
    let cancelled = false
    payrollService
      .getMonthly(month)
      .then((res) => {
        if (!cancelled) applyLoadedPayroll(res)
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(getErrorMessage(err, 'Không tải được dữ liệu bảng lương.'))
          setLoading(false)
        }
      })
    return () => {
      cancelled = true
    }
  }, [month, applyLoadedPayroll])

  const getDailyDraft = (row: StaffPayrollRow): DailyDraftRow => {
    const key = `${effectiveDay}:${row.deliveryPersonId}`
    if (dailyEdits[key]) return dailyEdits[key]
    const saved = row.attendance.find((a) => a.workDate === effectiveDay)
    return {
      status: saved?.status ?? 'FULL',
      overtimeHours: saved?.overtimeHours ?? 0,
      note: saved?.note ?? '',
    }
  }

  const updateDailyDraft = (row: StaffPayrollRow, patch: Partial<DailyDraftRow>) => {
    const key = `${effectiveDay}:${row.deliveryPersonId}`
    const current = getDailyDraft(row)
    setDailyEdits((prev) => ({ ...prev, [key]: { ...current, ...patch } }))
  }

  async function runAction(fn: () => Promise<void>, successTitle: string, successText: string) {
    setBusy(true)
    try {
      await fn()
      showToast('success', successTitle, successText)
      await reload()
    } catch (err) {
      const msg = getErrorMessage(err, 'Thao tác không thành công.')
      const isRule = /trùng lịch|nghỉ có lương|ứng lương|hạn mức|ngày công/i.test(msg)
      showToast('error', isRule ? 'Vi phạm quy định chấm công / ứng lương' : 'Không thể thực hiện', msg, isRule)
    } finally {
      setBusy(false)
    }
  }

  const leavesByDate = useMemo(() => {
    const map = new Map<string, LeaveSlot[]>()
    for (const slot of data?.leaveCalendar ?? []) {
      const list = map.get(slot.workDate) ?? []
      list.push(slot)
      map.set(slot.workDate, list)
    }
    return map
  }, [data?.leaveCalendar])

  const selectedAdvStaff = data?.rows.find((r) => r.deliveryPersonId === advStaffId) ?? null
  const allAdvances = (data?.rows ?? []).flatMap((r) => r.advances.map((a) => ({ ...a, staffName: r.fullName })))
  const allShortages = (data?.rows ?? []).flatMap((r) => r.shortages.map((s) => ({ ...s, staffName: r.fullName })))
  const allAdjustments = (data?.rows ?? []).flatMap((r) => r.adjustments)
  const modalLeaves = calendarModalDate ? (leavesByDate.get(calendarModalDate) ?? []) : []

  return (
    <div className="space-y-5">
      {toast ? (
        <div
          role={toast.tone === 'error' ? 'alert' : 'status'}
          onClick={() => {
            if (toast.isRuleAlert) setRulesDialogOpen(true)
            setToast(null)
          }}
          className={cn(
            'fixed inset-x-3 top-16 z-toast flex cursor-pointer items-start gap-3 rounded-2xl border p-3.5 shadow-lg backdrop-blur-md transition-all sm:inset-x-auto sm:right-5 sm:top-20 sm:w-[26rem] sm:p-4',
            toast.tone === 'error'
              ? 'border-destructive/40 bg-card/95 text-foreground ring-1 ring-destructive/20'
              : 'border-success/35 bg-card/95 text-foreground ring-1 ring-success/20',
          )}
        >
          <span
            className={cn(
              'mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full',
              toast.tone === 'error' ? 'bg-destructive/15 text-destructive' : 'bg-success/15 text-success',
            )}
          >
            {toast.tone === 'error' ? <AlertCircle className="h-4 w-4" /> : <CheckCircle2 className="h-4 w-4" />}
          </span>
          <div className="min-w-0 flex-1 space-y-1">
            <p className={cn('text-sm font-bold', toast.tone === 'error' ? 'text-destructive' : 'text-success')}>
              {toast.title}
            </p>
            <p className="text-xs leading-relaxed text-muted-foreground">{toast.text}</p>
            {toast.isRuleAlert ? (
              <p className="text-xs font-semibold text-primary underline">Bấm vào đây để xem chi tiết quy định →</p>
            ) : null}
          </div>
          <button
            type="button"
            aria-label="Đóng thông báo"
            onClick={(e) => {
              e.stopPropagation()
              setToast(null)
            }}
            className="rounded-lg p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ) : null}

      <PageHeader
        title="Bảng lương & Chấm công"
        description={
          data
            ? `Kỳ lương ${formatMonthVi(data.month)} · Chế độ ${data.settings.maxPaidLeaveDays} ngày nghỉ có lương/tháng không trùng lịch.`
            : 'Quản lý bảng lương, chấm công hàng ngày và lịch nghỉ phép.'
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Space.Compact>
              <AntButton icon={<LeftOutlined />} aria-label="Tháng trước" onClick={() => setMonth((m) => shiftMonth(m, -1))} />
              <DatePicker
                picker="month"
                allowClear={false}
                format="[Tháng] M / YYYY"
                value={dayjs(`${month}-01`)}
                onChange={(val) => {
                  if (val) setMonth(val.format('YYYY-MM'))
                }}
                style={{ width: 144 }}
              />
              <AntButton icon={<RightOutlined />} aria-label="Tháng sau" onClick={() => setMonth((m) => shiftMonth(m, 1))} />
            </Space.Compact>

            {isAdmin && data ? (
              <>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={busy}
                  onClick={() =>
                    void runAction(
                      async () => { await payrollService.initializeMonth(month) },
                      'Đã tạo bảng lương',
                      `Đã khởi tạo kỳ lương ${formatMonthVi(month)} cho toàn bộ nhân viên.`,
                    )
                  }
                >
                  <FilePlus2 className="h-4 w-4" aria-hidden="true" />
                  Tạo bảng lương
                </Button>
                <Button type="button" variant="outline" size="sm" onClick={() => exportPayrollCsv(data)}>
                  <Download className="h-4 w-4" aria-hidden="true" />
                  Xuất bảng lương
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setSettingsForm({ ...data.settings })
                    setSettingsDialog(true)
                  }}
                >
                  <Settings2 className="h-4 w-4" aria-hidden="true" />
                  Chính sách
                </Button>
              </>
            ) : null}
          </div>
        }
      />

      {loading && !data ? (
        <Card><LoadingBlock label="Đang tổng hợp bảng lương tháng…" /></Card>
      ) : error && !data ? (
        <Card><ErrorState error={error} onRetry={() => void reload()} /></Card>
      ) : data ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Card>
              <CardContent className="flex items-center gap-3.5 p-4">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary/15 text-primary">
                  <Wallet className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-xs font-semibold text-muted-foreground">Tổng thực lĩnh ({data.summary.staffCount} NV)</p>
                  <p className="text-xl font-extrabold tabular-nums">{formatVnd(data.summary.totalNet)}</p>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="flex items-center gap-3.5 p-4">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-accent/15 text-accent">
                  <Trophy className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-xs font-semibold text-muted-foreground">Thưởng hiệu suất & đề xuất</p>
                  <p className="text-xl font-extrabold tabular-nums">{formatVnd(data.summary.totalBonus)}</p>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="flex items-center gap-3.5 p-4">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-info-soft text-info">
                  <Coins className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-xs font-semibold text-muted-foreground">Tổng đã ứng trong tháng</p>
                  <p className="text-xl font-extrabold tabular-nums">{formatVnd(data.summary.totalAdvance)}</p>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="flex items-center gap-3.5 p-4">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-destructive/15 text-destructive">
                  <TrendingDown className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-xs font-semibold text-muted-foreground">Khấu trừ & phạt</p>
                  <p className="text-xl font-extrabold tabular-nums text-destructive">{formatVnd(data.summary.totalShortage)}</p>
                </div>
              </CardContent>
            </Card>
          </div>

          <Tabs value={activeTab} onValueChange={setTab}>
            <TabsList aria-label="Các mục bảng lương">
              <TabsTrigger value="summary">Bảng lương tháng ({data.rows.length})</TabsTrigger>
              <TabsTrigger value="attendance">Chấm công</TabsTrigger>
              <TabsTrigger value="leaves">Lịch nghỉ phép ({data.leaveCalendar.length})</TabsTrigger>
              <TabsTrigger value="advances">Ứng lương ({allAdvances.length})</TabsTrigger>
              <TabsTrigger value="shortages">Thiếu quỹ ({allShortages.length})</TabsTrigger>
            </TabsList>

            <TabsContent value="summary">
              <PayrollSummaryTab
                data={data}
                allAdjustments={allAdjustments}
                isAdmin={isAdmin}
                busy={busy}
                onOpenAdjustment={() => setAdjDialog(true)}
                onSelectPayslip={setPayslipStaff}
                onEditSalary={(row) => {
                  setEditStaff(row)
                  setEditBaseSalary(row.baseSalary)
                  setEditStdDays(row.standardWorkDays)
                  setEditAllowance(row.fuelAllowance)
                  setEditExtraBonus(row.extraBonus)
                  setEditNote(row.note ?? '')
                }}
                runAction={runAction}
              />
            </TabsContent>

            <TabsContent value="attendance">
              <AttendanceTab
                data={data}
                month={month}
                today={today}
                effectiveDay={effectiveDay}
                busy={busy}
                onSelectDay={(day, syncMonth) => {
                  setSelectedDay(day)
                  if (syncMonth) setMonth(syncMonth)
                }}
                onOpenLeavesTab={() => setTab('leaves')}
                getDailyDraft={getDailyDraft}
                updateDailyDraft={updateDailyDraft}
                runAction={runAction}
              />
            </TabsContent>

            <TabsContent value="leaves">
              <LeaveCalendarTab
                data={data}
                month={month}
                effectiveDay={effectiveDay}
                leavesByDate={leavesByDate}
                onChangeMonth={setMonth}
                onOpenDateModal={(date, type = 'PAID_LEAVE', note = '') => {
                  setCalendarModalDate(date)
                  setLeaveType(type)
                  setLeaveNote(note)
                }}
              />
            </TabsContent>

            <TabsContent value="advances">
              <AdvancesTab
                data={data}
                allAdvances={allAdvances}
                onOpenAdvanceDialog={() => setAdvDialog(true)}
              />
            </TabsContent>

            <TabsContent value="shortages">
              <ShortagesTab
                data={data}
                allShortages={allShortages}
                onOpenShortageDialog={() => setShDialog(true)}
                onSelectRepay={(sh, remaining) => {
                  setRepayTarget(sh)
                  setRepayAmount(remaining)
                }}
              />
            </TabsContent>
          </Tabs>
        </>
      ) : null}

      <PayrollDialogs
        data={data}
        month={month}
        isAdmin={isAdmin}
        busy={busy}
        runAction={runAction}
        calendarModalDate={calendarModalDate}
        setCalendarModalDate={setCalendarModalDate}
        modalLeaves={modalLeaves}
        leaveStaffId={leaveStaffId}
        setLeaveStaffId={setLeaveStaffId}
        leaveType={leaveType}
        setLeaveType={setLeaveType}
        leaveNote={leaveNote}
        setLeaveNote={setLeaveNote}
        adjDialog={adjDialog}
        setAdjDialog={setAdjDialog}
        adjStaffId={adjStaffId}
        setAdjStaffId={setAdjStaffId}
        adjKind={adjKind}
        setAdjKind={setAdjKind}
        adjAmount={adjAmount}
        setAdjAmount={setAdjAmount}
        adjReason={adjReason}
        setAdjReason={setAdjReason}
        rulesDialogOpen={rulesDialogOpen}
        setRulesDialogOpen={setRulesDialogOpen}
        advDialog={advDialog}
        setAdvDialog={setAdvDialog}
        advStaffId={advStaffId}
        setAdvStaffId={setAdvStaffId}
        selectedAdvStaff={selectedAdvStaff}
        advAmount={advAmount}
        setAdvAmount={setAdvAmount}
        advDate={advDate}
        setAdvDate={setAdvDate}
        advNote={advNote}
        setAdvNote={setAdvNote}
        shDialog={shDialog}
        setShDialog={setShDialog}
        shStaffId={shStaffId}
        setShStaffId={setShStaffId}
        shDate={shDate}
        setShDate={setShDate}
        shCategory={shCategory}
        setShCategory={setShCategory}
        shAmount={shAmount}
        setShAmount={setShAmount}
        shResolution={shResolution}
        setShResolution={setShResolution}
        shMonthly={shMonthly}
        setShMonthly={setShMonthly}
        shNote={shNote}
        setShNote={setShNote}
        repayTarget={repayTarget}
        setRepayTarget={setRepayTarget}
        repayAmount={repayAmount}
        setRepayAmount={setRepayAmount}
        editStaff={editStaff}
        setEditStaff={setEditStaff}
        editBaseSalary={editBaseSalary}
        setEditBaseSalary={setEditBaseSalary}
        editStdDays={editStdDays}
        setEditStdDays={setEditStdDays}
        editAllowance={editAllowance}
        setEditAllowance={setEditAllowance}
        editExtraBonus={editExtraBonus}
        setEditExtraBonus={setEditExtraBonus}
        editNote={editNote}
        setEditNote={setEditNote}
        settingsDialog={settingsDialog}
        setSettingsDialog={setSettingsDialog}
        settingsForm={settingsForm}
        setSettingsForm={setSettingsForm}
        payslipStaff={payslipStaff}
        setPayslipStaff={setPayslipStaff}
      />
    </div>
  )
}
