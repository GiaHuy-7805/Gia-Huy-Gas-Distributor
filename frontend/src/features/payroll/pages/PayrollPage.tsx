import {
  Calendar as AntCalendar,
  Badge as AntBadge,
  Button as AntButton,
  Card as AntCard,
  Col,
  DatePicker,
  Empty,
  Progress,
  Row,
  Space,
  Tag,
  Tooltip,
  Typography,
} from 'antd'
import { LeftOutlined, PlusOutlined, RightOutlined } from '@ant-design/icons'
import dayjs, { type Dayjs } from 'dayjs'
import {
  AlertCircle,
  Award,
  Banknote,
  Check,
  CheckCircle2,
  Coins,
  Download,
  FilePlus2,
  Gift,
  Plus,
  Printer,
  Save,
  Settings2,
  ShieldAlert,
  Trash2,
  TrendingDown,
  Trophy,
  Wallet,
  X,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { getErrorMessage } from '../../../shared/api/errors'
import { MoneyInput } from '../../../shared/components/MoneyInput'
import { PageHeader } from '../../../shared/components/PageHeader'
import { ErrorState, LoadingBlock } from '../../../shared/components/StateBlocks'
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  cn,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '../../../shared/ui'
import { formatDate, formatQuantity, formatVnd, getVietnamDateKey } from '../../../shared/utils/format'
import { useAuth } from '../../auth/useAuth'
import {
  payrollService,
  type AdjustmentKind,
  type AttendanceStatus,
  type BonusSettings,
  type LeaveSlot,
  type MonthlyPayrollResponse,
  type ShortageCategory,
  type ShortageEntry,
  type ShortageResolution,
  type StaffPayrollRow,
  type UpsertAttendancePayload,
} from '../services/payrollService'

const SHORTAGE_CATEGORY_LABELS: Record<ShortageCategory, string> = {
  CASH_LOSS: 'Thiếu / mất tiền giao hàng',
  SHELL_LOSS: 'Mất / đền vỏ bình',
  OTHER: 'Khấu trừ khác',
}

const SHORTAGE_RESOLUTION_LABELS: Record<ShortageResolution, string> = {
  REPAID_SAME_DAY: 'Bù ngay trong ngày',
  DEDUCT_SALARY: 'Trừ vào lương tháng',
  INSTALLMENT: 'Trừ dần nhiều tháng',
}

type FloatingNotice = {
  id: number
  tone: 'success' | 'error'
  title: string
  text: string
  isRuleAlert?: boolean
}

type DailyDraftRow = {
  status: AttendanceStatus
  overtimeHours: number
  note: string
}

function currentMonthKey(): string {
  return getVietnamDateKey().slice(0, 7)
}

function shiftMonth(monthKey: string, delta: number): string {
  const [y, m] = monthKey.split('-').map(Number)
  const d = new Date(y, (m || 1) - 1 + delta, 1)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

function formatMonthVi(monthKey: string): string {
  const [y, m] = monthKey.split('-')
  return `Tháng ${Number(m)} / ${y}`
}

function shiftDate(dateKey: string, deltaDays: number): string {
  const [y, m, d] = dateKey.split('-').map(Number)
  const dt = new Date(y, (m || 1) - 1, (d || 1) + deltaDays)
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`
}

function rankBadge(rank: number | null) {
  if (rank === 1) return <Badge variant="warning" className="gap-1"><Trophy className="h-3 w-3" />Top 1</Badge>
  if (rank === 2) return <Badge variant="info" className="gap-1"><Award className="h-3 w-3" />Top 2</Badge>
  if (rank === 3) return <Badge variant="secondary" className="gap-1"><Award className="h-3 w-3" />Top 3</Badge>
  return null
}

function exportPayrollCsv(data: MonthlyPayrollResponse) {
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

/** Trang Bảng lương, Chấm công hàng ngày & Lịch nghỉ phép (kiểu iPhone Calendar). */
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

  // State lưu các ô người dùng đang chỉnh sửa theo khóa `${workDate}:${staffId}`
  const [dailyEdits, setDailyEdits] = useState<Record<string, DailyDraftRow>>({})

  // Dialog đăng ký nghỉ phép trên lịch kiểu iPhone
  const [calendarModalDate, setCalendarModalDate] = useState<string | null>(null)
  const [leaveStaffId, setLeaveStaffId] = useState('')
  const [leaveType, setLeaveType] = useState<'PAID_LEAVE' | 'UNPAID_LEAVE'>('PAID_LEAVE')
  const [leaveNote, setLeaveNote] = useState('')

  // Dialog đề xuất thưởng / phạt (Admin & Manager)
  const [adjDialog, setAdjDialog] = useState(false)
  const [adjStaffId, setAdjStaffId] = useState('')
  const [adjKind, setAdjKind] = useState<AdjustmentKind>('BONUS')
  const [adjAmount, setAdjAmount] = useState(0)
  const [adjReason, setAdjReason] = useState('')

  // Dialog ứng lương
  const [advDialog, setAdvDialog] = useState(false)
  const [advStaffId, setAdvStaffId] = useState('')
  const [advAmount, setAdvAmount] = useState(0)
  const [advDate, setAdvDate] = useState(today)
  const [advNote, setAdvNote] = useState('')

  // Dialog thiếu quỹ / mất tiền
  const [shDialog, setShDialog] = useState(false)
  const [shStaffId, setShStaffId] = useState('')
  const [shDate, setShDate] = useState(today)
  const [shCategory, setShCategory] = useState<ShortageCategory>('CASH_LOSS')
  const [shAmount, setShAmount] = useState(0)
  const [shResolution, setShResolution] = useState<ShortageResolution>('DEDUCT_SALARY')
  const [shMonthly, setShMonthly] = useState(0)
  const [shNote, setShNote] = useState('')

  // Dialog thu bù thiếu quỹ
  const [repayTarget, setRepayTarget] = useState<(ShortageEntry & { staffName: string }) | null>(null)
  const [repayAmount, setRepayAmount] = useState(0)

  // Dialog sửa lương cơ bản (ADMIN only)
  const [editStaff, setEditStaff] = useState<StaffPayrollRow | null>(null)
  const [editBaseSalary, setEditBaseSalary] = useState(7_800_000)
  const [editStdDays, setEditStdDays] = useState(26)
  const [editAllowance, setEditAllowance] = useState(500_000)
  const [editExtraBonus, setEditExtraBonus] = useState(0)
  const [editNote, setEditNote] = useState('')

  // Dialog chính sách thưởng (ADMIN only)
  const [settingsDialog, setSettingsDialog] = useState(false)
  const [settingsForm, setSettingsForm] = useState<BonusSettings | null>(null)

  // Dialog phiếu lương cá nhân (Admin & Manager)
  const [payslipStaff, setPayslipStaff] = useState<StaffPayrollRow | null>(null)

  const showToast = useCallback((tone: 'success' | 'error', title: string, text: string, isRuleAlert = false) => {
    setToast({ id: Date.now(), tone, title, text, isRuleAlert })
  }, [])

  // Tự đóng thông báo xanh sau 4.5s; thông báo đỏ giữ lại để người dùng đọc hoặc click xem quy định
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
      const isRule =
        /trùng lịch|nghỉ có lương|ứng lương|hạn mức|ngày công/i.test(msg)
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
      {/* Thông báo nổi chồng trên trang (không chiếm diện tích trang); bấm trực tiếp hoặc dấu X để tắt */}
      {toast ? (
        <div
          role={toast.tone === 'error' ? 'alert' : 'status'}
          onClick={() => {
            if (toast.isRuleAlert) {
              setRulesDialogOpen(true)
              setToast(null)
            } else {
              setToast(null)
            }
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
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => exportPayrollCsv(data)}
                >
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
          {/* 4 KPI tổng hợp */}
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

            {/* ================= TAB 1: BẢNG LƯƠNG THÁNG ================= */}
            <TabsContent value="summary" className="space-y-4">
              <Card className="overflow-hidden">
                <CardHeader className="flex-row flex-wrap items-center justify-between gap-2 pb-3">
                  <div>
                    <CardTitle className="text-base">Bảng lương {formatMonthVi(data.month)}</CardTitle>
                    <p className="text-xs text-muted-foreground">
                      Top 1: {formatVnd(data.settings.top1Bonus)} · Top 2: {formatVnd(data.settings.top2Bonus)} · Top 3: {formatVnd(data.settings.top3Bonus)}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Button type="button" variant="outline" size="sm" onClick={() => setAdjDialog(true)}>
                      <Gift className="h-4 w-4" aria-hidden="true" />
                      Đề xuất thưởng / phạt
                    </Button>
                    {isAdmin ? (
                      <Button
                        type="button"
                        size="sm"
                        disabled={busy}
                        onClick={() =>
                          void runAction(
                            async () => { await payrollService.approveAll(data.month) },
                            'Đã duyệt bảng lương',
                            `Toàn bộ bảng lương ${formatMonthVi(data.month)} đã được duyệt.`,
                          )
                        }
                      >
                        <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                        Duyệt toàn bộ bảng lương
                      </Button>
                    ) : null}
                  </div>
                </CardHeader>
                <CardContent className="p-0">
                  {/* Giao diện thẻ bảng lương gọn cho di động (< md) */}
                  <div className="divide-y divide-border/75 md:hidden">
                    {data.rows.map((row) => (
                      <div key={row.deliveryPersonId} className="space-y-2.5 p-3.5">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-bold text-foreground">{row.fullName}</span>
                              {rankBadge(row.performanceRank)}
                              {row.status === 'FINALIZED' ? <Badge variant="success">Đã duyệt</Badge> : null}
                            </div>
                            <p className="mt-0.5 text-xs text-muted-foreground">
                              {row.workedDays}/{row.standardWorkDays} công · {row.overtimeHours}h TC · {formatQuantity(row.completedOrders)} đơn
                            </p>
                          </div>
                          <div className="shrink-0 text-right">
                            <p className="text-[11px] text-muted-foreground">Thực lĩnh</p>
                            <p className="text-base font-extrabold tabular-nums text-primary">{formatVnd(row.netSalary)}</p>
                          </div>
                        </div>

                        <div className="grid grid-cols-3 gap-2 rounded-xl bg-muted/40 px-2.5 py-2 text-xs tabular-nums">
                          <div>
                            <p className="text-[11px] text-muted-foreground">Lương + PC</p>
                            <p className="font-semibold">{formatVnd(row.earnedBaseSalary + row.overtimePay + row.allowance)}</p>
                          </div>
                          <div>
                            <p className="text-[11px] text-muted-foreground">Thưởng</p>
                            <p className="font-semibold text-success">{formatVnd(row.totalBonus)}</p>
                          </div>
                          <div>
                            <p className="text-[11px] text-muted-foreground">Ứng / Trừ</p>
                            <p className="font-semibold text-destructive">{formatVnd(row.totalAdvance + row.shortageDeduction)}</p>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-end gap-1.5">
                          <Button type="button" variant="outline" size="sm" onClick={() => setPayslipStaff(row)}>
                            <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                            Phiếu lương
                          </Button>
                          {isAdmin ? (
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => {
                                setEditStaff(row)
                                setEditBaseSalary(row.baseSalary)
                                setEditStdDays(row.standardWorkDays)
                                setEditAllowance(row.fuelAllowance)
                                setEditExtraBonus(row.extraBonus)
                                setEditNote(row.note ?? '')
                              }}
                            >
                              Sửa lương
                            </Button>
                          ) : null}
                          {isAdmin && row.status !== 'FINALIZED' ? (
                            <Button
                              type="button"
                              size="sm"
                              disabled={busy}
                              onClick={() =>
                                void runAction(
                                  async () => { await payrollService.finalizeStaffMonth(row.deliveryPersonId, data.month) },
                                  'Đã duyệt bảng lương',
                                  `Đã duyệt lương ${formatMonthVi(data.month)} cho ${row.fullName}.`,
                                )
                              }
                            >
                              Duyệt
                            </Button>
                          ) : null}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Giao diện bảng đầy đủ cho tablet & desktop (>= md) */}
                  <div className="hidden overflow-x-auto md:block">
                    <Table>
                      <TableHeader>
                        <TableRow className="hover:bg-transparent">
                          <TableHead className="w-10">STT</TableHead>
                          <TableHead>Nhân viên</TableHead>
                          <TableHead className="text-right">Công & Tăng ca</TableHead>
                          <TableHead className="text-right">Hiệu suất</TableHead>
                          <TableHead className="text-right">Lương + Phụ cấp</TableHead>
                          <TableHead className="text-right">Thưởng</TableHead>
                          <TableHead className="text-right">Ứng / Khấu trừ</TableHead>
                          <TableHead className="text-right">Thực lĩnh</TableHead>
                          <TableHead className="text-right">Thao tác</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {data.rows.map((row, idx) => (
                          <TableRow key={row.deliveryPersonId}>
                            <TableCell className="tabular-nums text-muted-foreground">{idx + 1}</TableCell>
                            <TableCell>
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="font-semibold text-foreground">{row.fullName}</span>
                                {rankBadge(row.performanceRank)}
                                {row.status === 'FINALIZED' ? <Badge variant="success">Đã duyệt</Badge> : null}
                              </div>
                              <p className="text-xs text-muted-foreground">
                                Cơ bản {formatVnd(row.baseSalary)} / {row.standardWorkDays} công
                              </p>
                            </TableCell>
                            <TableCell className="text-right tabular-nums">
                              <span className="font-semibold">{row.workedDays}</span> / {row.standardWorkDays} công
                              <p className="text-xs text-muted-foreground">
                                {row.overtimeHours > 0 ? `Tăng ca: ${row.overtimeHours}h` : 'Tăng ca: 0h'}
                                {row.paidLeaveDays > 0 ? ` · Phép: ${row.paidLeaveDays}` : ''}
                              </p>
                            </TableCell>
                            <TableCell className="text-right tabular-nums">
                              <span className="font-semibold">{formatQuantity(row.completedOrders)} đơn</span>
                              <p className="text-xs text-muted-foreground">{formatVnd(row.deliveredRevenue)}</p>
                            </TableCell>
                            <TableCell className="text-right tabular-nums">
                              <span className="font-semibold">{formatVnd(row.earnedBaseSalary + row.overtimePay + row.allowance)}</span>
                              <p className="text-xs text-muted-foreground">
                                Phụ cấp {formatVnd(row.allowance)}{row.overtimePay > 0 ? ` · TC ${formatVnd(row.overtimePay)}` : ''}
                              </p>
                            </TableCell>
                            <TableCell className="text-right tabular-nums">
                              <span className="font-semibold text-success">{formatVnd(row.totalBonus)}</span>
                              {row.rankBonus > 0 ? <p className="text-xs text-muted-foreground">Top: {formatVnd(row.rankBonus)}</p> : null}
                            </TableCell>
                            <TableCell className="text-right tabular-nums">
                              <span className="text-info">Ứng: {formatVnd(row.totalAdvance)}</span>
                              {row.shortageDeduction > 0 ? (
                                <p className="text-xs font-semibold text-destructive">Trừ: -{formatVnd(row.shortageDeduction)}</p>
                              ) : null}
                            </TableCell>
                            <TableCell className="text-right text-base font-extrabold tabular-nums text-primary">
                              {formatVnd(row.netSalary)}
                            </TableCell>
                            <TableCell className="text-right">
                              <div className="flex justify-end gap-1.5">
                                <Button type="button" variant="outline" size="sm" onClick={() => setPayslipStaff(row)}>
                                  <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                                  Phiếu
                                </Button>
                                {isAdmin ? (
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => {
                                      setEditStaff(row)
                                      setEditBaseSalary(row.baseSalary)
                                      setEditStdDays(row.standardWorkDays)
                                      setEditAllowance(row.fuelAllowance)
                                      setEditExtraBonus(row.extraBonus)
                                      setEditNote(row.note ?? '')
                                    }}
                                  >
                                    Sửa lương
                                  </Button>
                                ) : null}
                                {isAdmin && row.status !== 'FINALIZED' ? (
                                  <Button
                                    type="button"
                                    size="sm"
                                    disabled={busy}
                                    onClick={() =>
                                      void runAction(
                                        async () => { await payrollService.finalizeStaffMonth(row.deliveryPersonId, data.month) },
                                        'Đã duyệt bảng lương',
                                        `Đã duyệt lương ${formatMonthVi(data.month)} cho ${row.fullName}.`,
                                      )
                                    }
                                  >
                                    Duyệt
                                  </Button>
                                ) : null}
                              </div>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                </CardContent>
              </Card>

              {/* Danh sách đề xuất thưởng / phạt (Manager đề xuất -> Admin duyệt) */}
              {allAdjustments.length > 0 ? (
                <Card className="overflow-hidden">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-base">
                      Đề xuất thưởng / phạt tháng {data.month}
                      {data.pendingAdjustmentCount > 0 ? (
                        <Badge variant="warning" className="ml-2">{data.pendingAdjustmentCount} chờ duyệt</Badge>
                      ) : null}
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="p-0">
                    <Table>
                      <TableHeader>
                        <TableRow className="hover:bg-transparent">
                          <TableHead>Nhân viên</TableHead>
                          <TableHead>Loại</TableHead>
                          <TableHead>Lý do & Người đề xuất</TableHead>
                          <TableHead className="text-right">Số tiền</TableHead>
                          <TableHead>Trạng thái</TableHead>
                          {isAdmin ? <TableHead className="text-right">Duyệt</TableHead> : null}
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {allAdjustments.map((adj) => (
                          <TableRow key={adj.id}>
                            <TableCell className="font-semibold">{adj.staffName}</TableCell>
                            <TableCell>
                              {adj.kind === 'BONUS' ? <Badge variant="success">Thưởng</Badge> : <Badge variant="destructive">Phạt</Badge>}
                            </TableCell>
                            <TableCell>
                              <p className="text-sm">{adj.reason}</p>
                              <p className="text-xs text-muted-foreground">Đề xuất bởi: {adj.proposedByName}</p>
                            </TableCell>
                            <TableCell className={cn('text-right font-bold tabular-nums', adj.kind === 'BONUS' ? 'text-success' : 'text-destructive')}>
                              {adj.kind === 'BONUS' ? '+' : '-'}{formatVnd(adj.amount)}
                            </TableCell>
                            <TableCell>
                              {adj.status === 'APPROVED' ? <Badge variant="success">Đã duyệt</Badge> : adj.status === 'REJECTED' ? <Badge variant="secondary">Từ chối</Badge> : <Badge variant="warning">Chờ Admin duyệt</Badge>}
                            </TableCell>
                            {isAdmin ? (
                              <TableCell className="text-right">
                                {adj.status === 'PENDING' ? (
                                  <div className="flex justify-end gap-1.5">
                                    <Button
                                      type="button"
                                      size="sm"
                                      disabled={busy}
                                      onClick={() =>
                                        void runAction(
                                          async () => { await payrollService.reviewAdjustment(adj.id, true) },
                                          'Đã duyệt đề xuất',
                                          `Đã duyệt khoản ${adj.kind === 'BONUS' ? 'thưởng' : 'phạt'} cho ${adj.staffName}.`,
                                        )
                                      }
                                    >
                                      <Check className="h-3.5 w-3.5" /> Duyệt
                                    </Button>
                                    <Button
                                      type="button"
                                      size="sm"
                                      variant="outline"
                                      disabled={busy}
                                      onClick={() =>
                                        void runAction(
                                          async () => { await payrollService.reviewAdjustment(adj.id, false) },
                                          'Đã từ chối đề xuất',
                                          `Đã từ chối đề xuất của ${adj.staffName}.`,
                                        )
                                      }
                                    >
                                      Từ chối
                                    </Button>
                                  </div>
                                ) : null}
                              </TableCell>
                            ) : null}
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </CardContent>
                </Card>
              ) : null}
            </TabsContent>

            {/* ================= TAB 2: CHẤM CÔNG HÀNG NGÀY (LÀM MỜ NV NGHỈ + LƯU TỪNG NGƯỜI / TẤT CẢ) ================= */}
            <TabsContent value="attendance" className="space-y-4">
              <Card className="overflow-hidden">
                <CardHeader className="flex-row flex-wrap items-center justify-between gap-3 pb-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <CardTitle className="text-base">Chấm công ngày</CardTitle>
                    <Space.Compact size="middle">
                      <AntButton
                        icon={<LeftOutlined />}
                        aria-label="Ngày trước"
                        onClick={() => {
                          const prev = shiftDate(effectiveDay, -1)
                          setSelectedDay(prev)
                          const m = prev.slice(0, 7)
                          if (m !== month) setMonth(m)
                        }}
                      />
                      <DatePicker
                        aria-label="Chọn ngày chấm công"
                        value={dayjs(effectiveDay)}
                        allowClear={false}
                        format="DD/MM/YYYY"
                        onChange={(value: Dayjs | null) => {
                          if (!value) return
                          const next = value.format('YYYY-MM-DD')
                          setSelectedDay(next)
                          const m = next.slice(0, 7)
                          if (m !== month) setMonth(m)
                        }}
                        style={{ width: 142 }}
                      />
                      <AntButton
                        icon={<RightOutlined />}
                        aria-label="Ngày sau"
                        onClick={() => {
                          const next = shiftDate(effectiveDay, 1)
                          setSelectedDay(next)
                          const m = next.slice(0, 7)
                          if (m !== month) setMonth(m)
                        }}
                      />
                    </Space.Compact>
                    {effectiveDay !== today ? (
                      <AntButton
                        type="text"
                        size="small"
                        onClick={() => {
                          setSelectedDay(today)
                          setMonth(currentMonthKey())
                        }}
                      >
                        Hôm nay
                      </AntButton>
                    ) : null}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      size="sm"
                      disabled={busy}
                      onClick={() => {
                        const entries: UpsertAttendancePayload[] = data.rows
                          .filter((r) => {
                            const existing = r.attendance.find((a) => a.workDate === effectiveDay)
                            return existing?.status !== 'PAID_LEAVE' && existing?.status !== 'UNPAID_LEAVE'
                          })
                          .map((r) => {
                            const d = getDailyDraft(r)
                            return {
                              deliveryPersonId: r.deliveryPersonId,
                              workDate: effectiveDay,
                              status: d.status,
                              overtimeHours: d.overtimeHours,
                              note: d.note || undefined,
                            }
                          })
                        void runAction(
                          async () => { await payrollService.batchAttendance(entries) },
                          'Đã lưu chấm công tất cả',
                          `Đã lưu bảng chấm công ngày ${formatDate(effectiveDay)} cho ${entries.length} nhân viên.`,
                        )
                      }}
                    >
                      <Save className="h-4 w-4" />
                      Lưu chấm công tất cả
                    </Button>
                  </div>
                </CardHeader>

                <CardContent className="p-0">
                  {/* Giao diện thẻ gọn cho di động (< md): không phải kéo ngang */}
                  <div className="divide-y divide-border/75 md:hidden">
                    {data.rows.map((row) => {
                      const saved = row.attendance.find((a) => a.workDate === effectiveDay)
                      const draft = getDailyDraft(row)
                      const isOnLeave = saved?.status === 'PAID_LEAVE' || saved?.status === 'UNPAID_LEAVE'

                      return (
                        <div
                          key={row.deliveryPersonId}
                          className={cn('space-y-2.5 p-3.5', isOnLeave && 'bg-muted/45 opacity-70')}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className={cn('truncate text-sm font-bold', isOnLeave && 'line-through text-muted-foreground')}>
                                {row.fullName}
                              </p>
                              <p className="text-xs text-muted-foreground">
                                Tổng tháng: {row.workedDays} công · {row.overtimeHours}h tăng ca
                              </p>
                            </div>
                            {saved ? (
                              saved.status === 'PAID_LEAVE' ? (
                                <Badge variant="info">Nghỉ có lương</Badge>
                              ) : saved.status === 'UNPAID_LEAVE' ? (
                                <Badge variant="secondary">Nghỉ không lương</Badge>
                              ) : (
                                <Badge variant="success">Đã chấm</Badge>
                              )
                            ) : (
                              <Badge variant="outline">Chưa chấm</Badge>
                            )}
                          </div>

                          {isOnLeave ? (
                            <div className="flex items-center justify-between gap-2 rounded-xl bg-muted/60 px-3 py-2 text-xs text-muted-foreground">
                              <span className="truncate">Đã đăng ký nghỉ{saved?.note ? ` — ${saved.note}` : ''}</span>
                              <Button type="button" variant="ghost" size="sm" className="h-7 shrink-0 px-2 text-xs" onClick={() => setTab('leaves')}>
                                Xem lịch
                              </Button>
                            </div>
                          ) : (
                            <>
                              <div className="grid grid-cols-3 gap-1 rounded-xl bg-muted/70 p-1">
                                {(
                                  [
                                    { id: 'FULL', label: 'Đủ công' },
                                    { id: 'HALF', label: 'Nửa ngày' },
                                    { id: 'UNPAID_LEAVE', label: 'Nghỉ' },
                                  ] as const
                                ).map((opt) => (
                                  <button
                                    key={opt.id}
                                    type="button"
                                    onClick={() => updateDailyDraft(row, { status: opt.id })}
                                    className={cn(
                                      'rounded-lg px-2 py-1.5 text-xs font-semibold transition-all',
                                      draft.status === opt.id
                                        ? 'bg-primary text-primary-foreground shadow-xs'
                                        : 'text-muted-foreground hover:text-foreground',
                                    )}
                                  >
                                    {opt.label}
                                  </button>
                                ))}
                              </div>
                              <div className="grid grid-cols-[5.5rem_minmax(0,1fr)_auto] items-center gap-2">
                                <Input
                                  type="number"
                                  min={0}
                                  max={16}
                                  step={0.5}
                                  aria-label={`Giờ tăng ca của ${row.fullName}`}
                                  disabled={draft.status === 'UNPAID_LEAVE'}
                                  value={draft.overtimeHours}
                                  onChange={(e) =>
                                    updateDailyDraft(row, { overtimeHours: Math.max(0, Number(e.target.value) || 0) })
                                  }
                                  placeholder="TC (h)"
                                  className="h-9 tabular-nums text-xs"
                                />
                                <Input
                                  aria-label={`Ghi chú của ${row.fullName}`}
                                  value={draft.note}
                                  placeholder="Ghi chú ca làm..."
                                  onChange={(e) => updateDailyDraft(row, { note: e.target.value })}
                                  className="h-9 text-xs"
                                />
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  disabled={busy}
                                  onClick={() =>
                                    void runAction(
                                      async () => {
                                        await payrollService.upsertAttendance({
                                          deliveryPersonId: row.deliveryPersonId,
                                          workDate: effectiveDay,
                                          status: draft.status,
                                          overtimeHours: draft.overtimeHours,
                                          note: draft.note || undefined,
                                        })
                                      },
                                      'Đã lưu chấm công',
                                      `Đã lưu công ngày ${formatDate(effectiveDay)} cho ${row.fullName}.`,
                                    )
                                  }
                                >
                                  Lưu
                                </Button>
                              </div>
                            </>
                          )}
                        </div>
                      )
                    })}
                  </div>

                  {/* Giao diện bảng cho tablet & desktop (>= md) */}
                  <div className="hidden overflow-x-auto md:block">
                    <Table>
                      <TableHeader>
                        <TableRow className="hover:bg-transparent">
                          <TableHead className="w-10">STT</TableHead>
                          <TableHead>Nhân viên</TableHead>
                          <TableHead>Trạng thái ngày {formatDate(effectiveDay)}</TableHead>
                          <TableHead className="w-28">Tăng ca (giờ)</TableHead>
                          <TableHead>Ghi chú</TableHead>
                          <TableHead className="w-24 text-right">Lưu</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {data.rows.map((row, idx) => {
                          const saved = row.attendance.find((a) => a.workDate === effectiveDay)
                          const draft = getDailyDraft(row)
                          const isOnLeave = saved?.status === 'PAID_LEAVE' || saved?.status === 'UNPAID_LEAVE'

                          return (
                            <TableRow
                              key={row.deliveryPersonId}
                              className={cn(isOnLeave && 'bg-muted/45 opacity-60 hover:opacity-85')}
                            >
                              <TableCell className="tabular-nums text-muted-foreground">{idx + 1}</TableCell>
                              <TableCell>
                                <div className="flex items-center gap-2">
                                  <span className={cn('font-semibold', isOnLeave && 'line-through text-muted-foreground')}>
                                    {row.fullName}
                                  </span>
                                  {saved ? (
                                    saved.status === 'PAID_LEAVE' ? (
                                      <Badge variant="info">Nghỉ có lương</Badge>
                                    ) : saved.status === 'UNPAID_LEAVE' ? (
                                      <Badge variant="secondary">Nghỉ không lương</Badge>
                                    ) : (
                                      <Badge variant="success">Đã chấm</Badge>
                                    )
                                  ) : (
                                    <Badge variant="outline">Chưa chấm</Badge>
                                  )}
                                </div>
                                <p className="text-xs text-muted-foreground">Tổng tháng: {row.workedDays} công · {row.overtimeHours}h tăng ca</p>
                              </TableCell>
                              <TableCell>
                                {isOnLeave ? (
                                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                                    <span>Đã đăng ký nghỉ{saved?.note ? ` — ${saved.note}` : ''}</span>
                                    <Button type="button" variant="ghost" size="sm" className="h-7 px-2 text-xs" onClick={() => setTab('leaves')}>
                                      Xem lịch
                                    </Button>
                                  </div>
                                ) : (
                                  <div className="inline-flex rounded-xl bg-muted/70 p-1">
                                    {(
                                      [
                                        { id: 'FULL', label: 'Đủ công' },
                                        { id: 'HALF', label: 'Nửa ngày' },
                                        { id: 'UNPAID_LEAVE', label: 'Nghỉ' },
                                      ] as const
                                    ).map((opt) => (
                                      <button
                                        key={opt.id}
                                        type="button"
                                        onClick={() => updateDailyDraft(row, { status: opt.id })}
                                        className={cn(
                                          'rounded-lg px-2.5 py-1 text-xs font-semibold transition-all',
                                          draft.status === opt.id
                                            ? 'bg-primary text-primary-foreground shadow-xs'
                                            : 'text-muted-foreground hover:text-foreground',
                                        )}
                                      >
                                        {opt.label}
                                      </button>
                                    ))}
                                  </div>
                                )}
                              </TableCell>
                              <TableCell>
                                <Input
                                  type="number"
                                  min={0}
                                  max={16}
                                  step={0.5}
                                  disabled={isOnLeave || draft.status === 'UNPAID_LEAVE'}
                                  value={draft.overtimeHours}
                                  onChange={(e) =>
                                    updateDailyDraft(row, { overtimeHours: Math.max(0, Number(e.target.value) || 0) })
                                  }
                                  className="h-8 w-20 tabular-nums"
                                />
                              </TableCell>
                              <TableCell>
                                <Input
                                  disabled={isOnLeave}
                                  value={draft.note}
                                  placeholder="Ghi chú ca làm..."
                                  onChange={(e) => updateDailyDraft(row, { note: e.target.value })}
                                  className="h-8 text-xs"
                                />
                              </TableCell>
                              <TableCell className="text-right">
                                {!isOnLeave ? (
                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    disabled={busy}
                                    onClick={() =>
                                      void runAction(
                                        async () => {
                                          await payrollService.upsertAttendance({
                                            deliveryPersonId: row.deliveryPersonId,
                                            workDate: effectiveDay,
                                            status: draft.status,
                                            overtimeHours: draft.overtimeHours,
                                            note: draft.note || undefined,
                                          })
                                        },
                                        'Đã lưu chấm công',
                                        `Đã lưu công ngày ${formatDate(effectiveDay)} cho ${row.fullName}.`,
                                      )
                                    }
                                  >
                                    Lưu
                                  </Button>
                                ) : null}
                              </TableCell>
                            </TableRow>
                          )
                        })}
                      </TableBody>
                    </Table>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            {/* ================= TAB 3: LỊCH NGHỈ PHÉP HIỆN ĐẠI CHUẨN ANT DESIGN PRO ================= */}
            <TabsContent value="leaves">
              <Row gutter={[16, 16]} align="stretch">
                <Col xs={24} xl={17}>
                  <AntCard styles={{ body: { padding: '14px 16px' } }}>
                    <AntCalendar
                      value={dayjs(`${month}-01`)}
                      onSelect={(date: Dayjs, info) => {
                        if (info.source === 'date') {
                          const picked = date.format('YYYY-MM-DD')
                          const pickedMonth = picked.slice(0, 7)
                          if (pickedMonth !== month) setMonth(pickedMonth)
                          setCalendarModalDate(picked)
                          setLeaveType('PAID_LEAVE')
                          setLeaveNote('')
                        }
                      }}
                      headerRender={() => (
                        <div
                          style={{
                            display: 'flex',
                            flexWrap: 'wrap',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: 10,
                            paddingBottom: 14,
                            marginBottom: 8,
                            borderBottom: '1px solid hsl(var(--border))',
                          }}
                        >
                          <Space size={8} wrap>
                            <Space.Compact size="small">
                              <AntButton icon={<LeftOutlined />} aria-label="Tháng trước" onClick={() => setMonth((m) => shiftMonth(m, -1))} />
                              <AntButton onClick={() => setMonth(currentMonthKey())}>Hôm nay</AntButton>
                              <AntButton icon={<RightOutlined />} aria-label="Tháng sau" onClick={() => setMonth((m) => shiftMonth(m, 1))} />
                            </Space.Compact>
                            <Typography.Title level={5} style={{ margin: 0 }}>
                              Lịch nghỉ phép — {formatMonthVi(data.month)}
                            </Typography.Title>
                          </Space>

                          <Space size={12} wrap>
                            <AntBadge status="processing" text="Nghỉ có lương" />
                            <AntBadge status="default" text="Nghỉ không lương" />
                            <AntButton
                              type="primary"
                              size="small"
                              icon={<PlusOutlined />}
                              onClick={() => {
                                setCalendarModalDate(effectiveDay)
                                setLeaveType('PAID_LEAVE')
                                setLeaveNote('')
                              }}
                            >
                              Đăng ký nghỉ
                            </AntButton>
                          </Space>
                        </div>
                      )}
                      cellRender={(current, info) => {
                        if (info.type !== 'date') return info.originNode
                        const dateStr = current.format('YYYY-MM-DD')
                        const dayLeaves = leavesByDate.get(dateStr) ?? []
                        if (dayLeaves.length === 0) return null
                        return (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 3, marginTop: 2 }}>
                            {dayLeaves.map((slot) => (
                              <Tooltip
                                key={slot.id}
                                title={`${slot.fullName} · ${slot.status === 'PAID_LEAVE' ? 'Nghỉ có lương' : 'Nghỉ không lương'}${slot.note ? ` (${slot.note})` : ''}`}
                              >
                                <Tag
                                  color={slot.status === 'PAID_LEAVE' ? 'blue' : 'default'}
                                  style={{
                                    marginInlineEnd: 0,
                                    padding: '0 6px',
                                    fontSize: 11,
                                    lineHeight: '18px',
                                    overflow: 'hidden',
                                    textOverflow: 'ellipsis',
                                    whiteSpace: 'nowrap',
                                    maxWidth: '100%',
                                  }}
                                >
                                  {slot.fullName}
                                </Tag>
                              </Tooltip>
                            ))}
                          </div>
                        )
                      }}
                    />
                  </AntCard>
                </Col>

                <Col xs={24} xl={7}>
                  <Space orientation="vertical" size={16} style={{ width: '100%' }}>
                    <AntCard
                      size="small"
                      title={`Quỹ phép có lương (${data.settings.maxPaidLeaveDays} ngày/tháng)`}
                    >
                      <Space orientation="vertical" size={10} style={{ width: '100%' }}>
                        {data.rows.map((row) => {
                          const maxDays = Math.max(1, data.settings.maxPaidLeaveDays)
                          const pct = Math.min(100, Math.round((row.paidLeaveDays / maxDays) * 100))
                          return (
                            <div key={row.deliveryPersonId}>
                              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 2 }}>
                                <Typography.Text strong ellipsis style={{ maxWidth: 165 }}>{row.fullName}</Typography.Text>
                                <Typography.Text type={row.paidLeaveDays >= maxDays ? 'warning' : 'secondary'}>
                                  {row.paidLeaveDays}/{maxDays} ngày
                                </Typography.Text>
                              </div>
                              <Progress
                                percent={pct}
                                showInfo={false}
                                size="small"
                                status={row.paidLeaveDays >= maxDays ? 'exception' : 'active'}
                              />
                            </div>
                          )
                        })}
                      </Space>
                    </AntCard>

                    <AntCard
                      size="small"
                      title={`Đã đăng ký tháng này (${data.leaveCalendar.length})`}
                    >
                      {data.leaveCalendar.length === 0 ? (
                        <Empty
                          image={Empty.PRESENTED_IMAGE_SIMPLE}
                          description="Nhấn vào bất kỳ ngày nào trên lịch để đăng ký nghỉ"
                          style={{ marginBlock: 12 }}
                        />
                      ) : (
                        <Space orientation="vertical" size={8} style={{ width: '100%' }}>
                          {data.leaveCalendar.map((slot) => (
                            <button
                              key={slot.id}
                              type="button"
                              onClick={() => {
                                setCalendarModalDate(slot.workDate)
                                setLeaveType(slot.status === 'UNPAID_LEAVE' ? 'UNPAID_LEAVE' : 'PAID_LEAVE')
                                setLeaveNote(slot.note ?? '')
                              }}
                              className="flex w-full items-center justify-between gap-2 rounded-lg border border-border px-2.5 py-2 text-left transition-colors hover:bg-muted/50"
                            >
                              <div style={{ minWidth: 0 }}>
                                <Typography.Text strong ellipsis style={{ display: 'block', fontSize: 13 }}>
                                  {slot.fullName}
                                </Typography.Text>
                                <Typography.Text type="secondary" style={{ display: 'block', fontSize: 11 }}>
                                  {formatDate(slot.workDate)}{slot.note ? ` · ${slot.note}` : ''}
                                </Typography.Text>
                              </div>
                              <Tag color={slot.status === 'PAID_LEAVE' ? 'blue' : 'default'} style={{ marginInlineEnd: 0 }}>
                                {slot.status === 'PAID_LEAVE' ? 'Có lương' : 'Không lương'}
                              </Tag>
                            </button>
                          ))}
                        </Space>
                      )}
                    </AntCard>
                  </Space>
                </Col>
              </Row>
            </TabsContent>

            {/* ================= TAB 4: ỨNG LƯƠNG ================= */}
            <TabsContent value="advances" className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm text-muted-foreground">Theo dõi hạn mức và lịch sử ứng lương tháng {data.month}.</p>
                <Button type="button" onClick={() => setAdvDialog(true)}>
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Tạo phiếu ứng lương
                </Button>
              </div>

              <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                {data.rows.map((row) => (
                  <Card key={row.deliveryPersonId}>
                    <CardContent className="space-y-2 p-4">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold">{row.fullName}</span>
                        {row.advanceEligible ? (
                          <Badge variant="success">Đủ điều kiện ({row.workedDays} công)</Badge>
                        ) : (
                          <Badge variant="secondary">{row.workedDays} công</Badge>
                        )}
                      </div>
                      <div className="grid grid-cols-2 gap-2 rounded-xl bg-muted/40 p-2.5 text-xs">
                        <div>
                          <span className="text-muted-foreground">Lương tích lũy</span>
                          <p className="font-bold tabular-nums">{formatVnd(row.earnedBaseSalary)}</p>
                        </div>
                        <div>
                          <span className="text-muted-foreground">Hạn mức còn được ứng</span>
                          <p className="font-bold tabular-nums text-primary">{formatVnd(row.maxAllowedAdvance)}</p>
                        </div>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        Đã ứng tháng này: <strong className="tabular-nums text-foreground">{formatVnd(row.totalAdvance)}</strong>
                      </p>
                    </CardContent>
                  </Card>
                ))}
              </div>

              <Card className="overflow-hidden">
                <CardHeader className="pb-3"><CardTitle className="text-base">Lịch sử ứng lương {formatMonthVi(data.month)}</CardTitle></CardHeader>
                <CardContent className="p-0">
                  {allAdvances.length === 0 ? (
                    <p className="py-8 text-center text-sm text-muted-foreground">Chưa có phiếu ứng lương nào trong tháng này.</p>
                  ) : (
                    <Table>
                      <TableHeader>
                        <TableRow className="hover:bg-transparent">
                          <TableHead>Ngày ứng</TableHead>
                          <TableHead>Nhân viên</TableHead>
                          <TableHead>Ghi chú</TableHead>
                          <TableHead className="text-right">Số tiền ứng</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {allAdvances.map((adv) => (
                          <TableRow key={adv.id}>
                            <TableCell className="tabular-nums">{formatDate(adv.advanceDate)}</TableCell>
                            <TableCell className="font-semibold">{adv.staffName}</TableCell>
                            <TableCell className="text-muted-foreground">{adv.note ?? '—'}</TableCell>
                            <TableCell className="text-right font-bold tabular-nums text-info">{formatVnd(adv.amount)}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            {/* ================= TAB 5: THIẾU QUỸ & ĐỀN BÙ ================= */}
            <TabsContent value="shortages" className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm text-muted-foreground">Quản lý khoản thiếu quỹ, mất tiền giao hàng hoặc đền vỏ bình.</p>
                <Button type="button" variant="destructive" onClick={() => setShDialog(true)}>
                  <ShieldAlert className="h-4 w-4" aria-hidden="true" />
                  Ghi nhận thiếu quỹ
                </Button>
              </div>

              <Card className="overflow-hidden">
                <CardContent className="p-0">
                  {allShortages.length === 0 ? (
                    <p className="py-10 text-center text-sm text-muted-foreground">Không có phát sinh thiếu quỹ nào trong {formatMonthVi(data.month)}.</p>
                  ) : (
                    <Table>
                      <TableHeader>
                        <TableRow className="hover:bg-transparent">
                          <TableHead>Ngày</TableHead>
                          <TableHead>Nhân viên</TableHead>
                          <TableHead>Loại & Xử lý</TableHead>
                          <TableHead className="text-right">Số tiền</TableHead>
                          <TableHead className="text-right">Còn thiếu</TableHead>
                          <TableHead>Trạng thái</TableHead>
                          <TableHead className="text-right">Thao tác</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {allShortages.map((sh) => {
                          const rem = Math.max(0, sh.amount - sh.repaidAmount)
                          return (
                            <TableRow key={sh.id}>
                              <TableCell className="tabular-nums">{formatDate(sh.incidentDate)}</TableCell>
                              <TableCell>
                                <p className="font-semibold">{sh.staffName}</p>
                                {sh.note ? <p className="text-xs text-muted-foreground">{sh.note}</p> : null}
                              </TableCell>
                              <TableCell>
                                <p className="text-xs font-semibold">{SHORTAGE_CATEGORY_LABELS[sh.category]}</p>
                                <p className="text-xs text-muted-foreground">
                                  {SHORTAGE_RESOLUTION_LABELS[sh.resolution]}
                                  {sh.resolution === 'INSTALLMENT' ? ` (${formatVnd(sh.monthlyDeduction)}/tháng)` : ''}
                                </p>
                              </TableCell>
                              <TableCell className="text-right font-semibold tabular-nums">{formatVnd(sh.amount)}</TableCell>
                              <TableCell className="text-right font-bold tabular-nums text-destructive">{formatVnd(rem)}</TableCell>
                              <TableCell>
                                {sh.status === 'SETTLED' ? <Badge variant="success">Đã bù xong</Badge> : <Badge variant="destructive">Chưa tất toán</Badge>}
                              </TableCell>
                              <TableCell className="text-right">
                                {sh.status === 'OPEN' && rem > 0 ? (
                                  <Button type="button" size="sm" variant="outline" onClick={() => { setRepayTarget(sh); setRepayAmount(rem) }}>
                                    <Banknote className="h-3.5 w-3.5" aria-hidden="true" /> Thu bù
                                  </Button>
                                ) : null}
                              </TableCell>
                            </TableRow>
                          )
                        })}
                      </TableBody>
                    </Table>
                  )}
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </>
      ) : null}

      {/* Dialog Đăng ký / Quản lý nghỉ phép cho 1 ngày trên lịch */}
      <Dialog open={calendarModalDate !== null} onOpenChange={(o) => !o && setCalendarModalDate(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Lịch nghỉ ngày {calendarModalDate ? formatDate(calendarModalDate) : ''}</DialogTitle>
            <DialogDescription>Đăng ký nghỉ phép cho nhân viên; nghỉ có lương sẽ hiển thị thông báo trên Dashboard trong ngày đó.</DialogDescription>
          </DialogHeader>

          {modalLeaves.length > 0 ? (
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Đang đăng ký nghỉ ngày này</p>
              {modalLeaves.map((slot) => (
                <div key={slot.id} className="flex items-center justify-between gap-2 rounded-xl border bg-muted/35 px-3 py-2 text-sm">
                  <div>
                    <p className="font-semibold">{slot.fullName}</p>
                    <p className="text-xs text-muted-foreground">
                      {slot.status === 'PAID_LEAVE' ? 'Nghỉ có lương' : 'Nghỉ không lương'}
                      {slot.note ? ` · ${slot.note}` : ''}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-destructive hover:bg-destructive/10"
                    title="Hủy đăng ký nghỉ"
                    disabled={busy}
                    onClick={() =>
                      void runAction(
                        async () => { await payrollService.deleteAttendance(slot.deliveryPersonId, slot.workDate) },
                        'Đã hủy lịch nghỉ',
                        `Đã gỡ lịch nghỉ ngày ${formatDate(slot.workDate)} của ${slot.fullName}.`,
                      )
                    }
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              ))}
            </div>
          ) : null}

          <div className="space-y-3 border-t pt-3">
            <div className="space-y-1.5">
              <Label>Chọn nhân viên đăng ký nghỉ</Label>
              <Select value={leaveStaffId} onValueChange={setLeaveStaffId}>
                <SelectTrigger><SelectValue placeholder="Chọn nhân viên" /></SelectTrigger>
                <SelectContent>
                  {(data?.rows ?? []).map((r) => (
                    <SelectItem key={r.deliveryPersonId} value={r.deliveryPersonId}>
                      {r.fullName} (Đã dùng {r.paidLeaveDays}/{data?.settings.maxPaidLeaveDays ?? 3} ngày phép)
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Hình thức nghỉ</Label>
              <Select value={leaveType} onValueChange={(v) => setLeaveType(v as 'PAID_LEAVE' | 'UNPAID_LEAVE')}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="PAID_LEAVE">Nghỉ có lương</SelectItem>
                  <SelectItem value="UNPAID_LEAVE">Nghỉ không lương</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="leave-note">Ghi chú</Label>
              <Input id="leave-note" value={leaveNote} onChange={(e) => setLeaveNote(e.target.value)} placeholder="VD: Xin nghỉ việc gia đình" />
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setCalendarModalDate(null)}>Đóng</Button>
            <Button
              type="button"
              disabled={busy || !calendarModalDate || !leaveStaffId}
              onClick={() => {
                if (!calendarModalDate) return
                const targetDate = calendarModalDate
                const staffName = data?.rows.find((r) => r.deliveryPersonId === leaveStaffId)?.fullName ?? ''
                void runAction(
                  async () => {
                    await payrollService.upsertAttendance({
                      deliveryPersonId: leaveStaffId,
                      workDate: targetDate,
                      status: leaveType,
                      note: leaveNote || undefined,
                    })
                    setLeaveNote('')
                    setCalendarModalDate(null)
                  },
                  'Đã đăng ký nghỉ phép',
                  `Đã ghi nhận ${staffName} ${leaveType === 'PAID_LEAVE' ? 'nghỉ có lương' : 'nghỉ không lương'} ngày ${formatDate(targetDate)}.`,
                )
              }}
            >
              Đăng ký nghỉ
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog Đề xuất thưởng / phạt (Admin & Manager) */}
      <Dialog open={adjDialog} onOpenChange={setAdjDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Đề xuất thưởng / phạt</DialogTitle>
            <DialogDescription>
              {isAdmin ? 'Admin tạo sẽ áp dụng ngay vào bảng lương tháng.' : 'Đề xuất của Quản lý sẽ gửi lên Admin duyệt trước khi cộng/trừ lương.'}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label>Nhân viên</Label>
              <Select value={adjStaffId} onValueChange={setAdjStaffId}>
                <SelectTrigger><SelectValue placeholder="Chọn nhân viên" /></SelectTrigger>
                <SelectContent>
                  {(data?.rows ?? []).map((r) => (
                    <SelectItem key={r.deliveryPersonId} value={r.deliveryPersonId}>{r.fullName}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Loại</Label>
                <Select value={adjKind} onValueChange={(v) => setAdjKind(v as AdjustmentKind)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="BONUS">Thưởng thêm</SelectItem>
                    <SelectItem value="PENALTY">Phạt / Khấu trừ</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="adj-amount">Số tiền (VND)</Label>
                <MoneyInput id="adj-amount" value={adjAmount} onChange={(v) => setAdjAmount(v ?? 0)} />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="adj-reason">Lý do <span className="text-destructive">*</span></Label>
              <Input id="adj-reason" value={adjReason} onChange={(e) => setAdjReason(e.target.value)} placeholder="VD: Giao gấp ca tối / Đi trễ nhiều lần" />
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setAdjDialog(false)}>Hủy</Button>
            <Button
              type="button"
              disabled={busy || !adjStaffId || adjAmount <= 0 || !adjReason.trim()}
              onClick={() =>
                void runAction(
                  async () => {
                    await payrollService.createAdjustment({
                      deliveryPersonId: adjStaffId,
                      payrollMonth: month,
                      kind: adjKind,
                      amount: adjAmount,
                      reason: adjReason.trim(),
                    })
                    setAdjDialog(false)
                    setAdjAmount(0)
                    setAdjReason('')
                  },
                  isAdmin ? 'Đã áp dụng thưởng/phạt' : 'Đã gửi đề xuất',
                  isAdmin ? 'Đã cập nhật trực tiếp vào bảng lương tháng.' : 'Đề xuất đã được gửi chờ Admin duyệt.',
                )
              }
            >
              {isAdmin ? 'Áp dụng ngay' : 'Gửi đề xuất'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog Quy định chấm công, nghỉ phép & ứng lương (chỉ mở khi click thông báo đỏ vi phạm quy định) */}
      <Dialog open={rulesDialogOpen} onOpenChange={setRulesDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Quy định nghỉ phép & ứng lương</DialogTitle>
            <DialogDescription>Các quy tắc đang áp dụng tự động tại Đại lý Gas Gia Huy</DialogDescription>
          </DialogHeader>
          <ul className="list-disc space-y-2 pl-5 text-sm text-foreground">
            <li>
              <strong>Nghỉ có lương</strong>: Mỗi nhân viên được đăng ký tối đa{' '}
              <strong>{data?.settings.maxPaidLeaveDays ?? 3} ngày / tháng</strong>.
            </li>
            <li>
              <strong>Chống trùng lịch nghỉ</strong>: Trong cùng một ngày chỉ duy nhất <strong>1 nhân viên</strong> được đăng ký nghỉ có lương để đảm bảo đủ người giao hàng.
            </li>
            <li>
              <strong>Điều kiện ứng lương</strong>: Chỉ được ứng sau khi đạt tối thiểu{' '}
              <strong>{data?.settings.minWorkDaysForAdvance ?? 7} ngày công</strong> trong tháng.
            </li>
            <li>
              <strong>Hạn mức ứng tối đa</strong>: Không vượt quá{' '}
              <strong>{data?.settings.maxAdvancePercent ?? 75}%</strong> lương đã tích lũy (sau khi trừ khoản đã ứng và nợ thiếu quỹ chưa bù).
            </li>
          </ul>
          <DialogFooter>
            <Button type="button" onClick={() => setRulesDialogOpen(false)}>Đã hiểu</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog Tạo phiếu ứng lương */}
      <Dialog open={advDialog} onOpenChange={setAdvDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Tạo phiếu ứng lương</DialogTitle>
            <DialogDescription>Nhập số tiền nhân viên đề nghị ứng trong {formatMonthVi(month)}.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label>Nhân viên</Label>
              <Select value={advStaffId} onValueChange={setAdvStaffId}>
                <SelectTrigger><SelectValue placeholder="Chọn nhân viên" /></SelectTrigger>
                <SelectContent>
                  {(data?.rows ?? []).map((r) => (
                    <SelectItem key={r.deliveryPersonId} value={r.deliveryPersonId}>
                      {r.fullName} — Hạn mức: {formatVnd(r.maxAllowedAdvance)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {selectedAdvStaff ? (
              <div className="rounded-xl bg-muted/50 p-3 text-xs space-y-1">
                <p>Ngày công hiện tại: <strong>{selectedAdvStaff.workedDays} công</strong> · Lương tích lũy: <strong>{formatVnd(selectedAdvStaff.earnedBaseSalary)}</strong></p>
                <p>Hạn mức còn được ứng: <strong className="text-primary">{formatVnd(selectedAdvStaff.maxAllowedAdvance)}</strong></p>
              </div>
            ) : null}
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="adv-amount">Số tiền ứng (VND)</Label>
                <MoneyInput id="adv-amount" value={advAmount} onChange={(v) => setAdvAmount(v ?? 0)} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="adv-date">Ngày ứng</Label>
                <DatePicker
                  id="adv-date"
                  value={dayjs(advDate)}
                  allowClear={false}
                  format="DD/MM/YYYY"
                  getPopupContainer={(trigger) => trigger.parentElement ?? document.body}
                  onChange={(value: Dayjs | null) => {
                    if (value) setAdvDate(value.format('YYYY-MM-DD'))
                  }}
                  style={{ width: '100%' }}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="adv-note">Ghi chú</Label>
              <Input id="adv-note" value={advNote} onChange={(e) => setAdvNote(e.target.value)} placeholder="VD: Ứng lương giữa tháng ngày 15" />
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setAdvDialog(false)}>Đóng</Button>
            <Button
              type="button"
              disabled={busy || !advStaffId || advAmount <= 0}
              onClick={() =>
                void runAction(
                  async () => {
                    await payrollService.createAdvance({
                      deliveryPersonId: advStaffId,
                      payrollMonth: month,
                      advanceDate: advDate,
                      amount: advAmount,
                      note: advNote || undefined,
                    })
                    setAdvDialog(false)
                    setAdvAmount(0)
                    setAdvNote('')
                  },
                  'Đã ghi nhận ứng lương',
                  `Đã lập phiếu ứng lương ${formatVnd(advAmount)}.`,
                )
              }
            >
              Xác nhận ứng lương
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog Ghi nhận thiếu quỹ / mất tiền */}
      <Dialog open={shDialog} onOpenChange={setShDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Ghi nhận thiếu quỹ / mất tiền</DialogTitle>
            <DialogDescription>Chọn bù ngay trong ngày hoặc ghi nợ trừ lương tháng / trả góp.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label>Nhân viên</Label>
              <Select value={shStaffId} onValueChange={setShStaffId}>
                <SelectTrigger><SelectValue placeholder="Chọn nhân viên" /></SelectTrigger>
                <SelectContent>
                  {(data?.rows ?? []).map((r) => (
                    <SelectItem key={r.deliveryPersonId} value={r.deliveryPersonId}>{r.fullName}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="sh-date">Ngày phát sinh</Label>
                <DatePicker
                  id="sh-date"
                  value={dayjs(shDate)}
                  allowClear={false}
                  format="DD/MM/YYYY"
                  getPopupContainer={(trigger) => trigger.parentElement ?? document.body}
                  onChange={(value: Dayjs | null) => {
                    if (value) setShDate(value.format('YYYY-MM-DD'))
                  }}
                  style={{ width: '100%' }}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Phân loại</Label>
                <Select value={shCategory} onValueChange={(v) => setShCategory(v as ShortageCategory)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {(Object.keys(SHORTAGE_CATEGORY_LABELS) as ShortageCategory[]).map((k) => (
                      <SelectItem key={k} value={k}>{SHORTAGE_CATEGORY_LABELS[k]}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="sh-amount">Số tiền thiếu (VND)</Label>
                <MoneyInput id="sh-amount" value={shAmount} onChange={(v) => setShAmount(v ?? 0)} />
              </div>
              <div className="space-y-1.5">
                <Label>Hướng xử lý</Label>
                <Select value={shResolution} onValueChange={(v) => setShResolution(v as ShortageResolution)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {(Object.keys(SHORTAGE_RESOLUTION_LABELS) as ShortageResolution[]).map((k) => (
                      <SelectItem key={k} value={k}>{SHORTAGE_RESOLUTION_LABELS[k]}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            {shResolution === 'INSTALLMENT' ? (
              <div className="space-y-1.5">
                <Label htmlFor="sh-monthly">Mức trừ mỗi tháng (VND)</Label>
                <MoneyInput id="sh-monthly" value={shMonthly} onChange={(v) => setShMonthly(v ?? 0)} />
              </div>
            ) : null}
            <div className="space-y-1.5">
              <Label htmlFor="sh-note">Ghi chú nguyên nhân</Label>
              <Input id="sh-note" value={shNote} onChange={(e) => setShNote(e.target.value)} placeholder="VD: Thối nhầm tiền đơn hàng" />
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setShDialog(false)}>Đóng</Button>
            <Button
              type="button"
              variant="destructive"
              disabled={busy || !shStaffId || shAmount <= 0}
              onClick={() =>
                void runAction(
                  async () => {
                    await payrollService.createShortage({
                      deliveryPersonId: shStaffId,
                      incidentDate: shDate,
                      category: shCategory,
                      amount: shAmount,
                      resolution: shResolution,
                      monthlyDeduction: shResolution === 'INSTALLMENT' ? shMonthly : undefined,
                      note: shNote || undefined,
                    })
                    setShDialog(false)
                    setShAmount(0)
                    setShNote('')
                  },
                  'Đã ghi nhận thiếu quỹ',
                  `Đã lưu khoản thiếu quỹ ${formatVnd(shAmount)}.`,
                )
              }
            >
              Lưu ghi nhận
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog Thu bù tiền mặt */}
      <Dialog open={repayTarget !== null} onOpenChange={(o) => !o && setRepayTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Thu bù thiếu quỹ — {repayTarget?.staffName}</DialogTitle>
            <DialogDescription>Nhân viên nộp tiền bù trực tiếp để giảm hoặc tất toán khoản thiếu trước kỳ lương.</DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="repay-amount">Số tiền nhân viên nộp bù (VND)</Label>
            <MoneyInput id="repay-amount" value={repayAmount} onChange={(v) => setRepayAmount(v ?? 0)} />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setRepayTarget(null)}>Hủy</Button>
            <Button
              type="button"
              disabled={busy || !repayTarget || repayAmount <= 0}
              onClick={() => {
                if (!repayTarget) return
                const targetId = repayTarget.id
                void runAction(
                  async () => {
                    await payrollService.repayShortage(targetId, repayAmount)
                    setRepayTarget(null)
                  },
                  'Đã thu bù thành công',
                  `Đã ghi nhận thu bù ${formatVnd(repayAmount)}.`,
                )
              }}
            >
              Xác nhận đã thu bù
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog Chỉnh sửa lương cơ bản (ADMIN ONLY) */}
      <Dialog open={editStaff !== null} onOpenChange={(o) => !o && setEditStaff(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Chỉnh sửa lương cơ bản — {editStaff?.fullName}</DialogTitle>
            <DialogDescription>Chỉ Admin được điều chỉnh lương cơ bản, phụ cấp và thưởng thêm.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="edit-base">Lương cơ bản (VND)</Label>
              <MoneyInput id="edit-base" value={editBaseSalary} onChange={(v) => setEditBaseSalary(v ?? 0)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="edit-days">Công chuẩn / tháng</Label>
              <Input id="edit-days" type="number" min={1} max={31} value={editStdDays} onChange={(e) => setEditStdDays(Number(e.target.value) || 26)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="edit-allow">Phụ cấp xăng xe (VND)</Label>
              <MoneyInput id="edit-allow" value={editAllowance} onChange={(v) => setEditAllowance(v ?? 0)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="edit-extra">Thưởng thêm {formatMonthVi(month)}</Label>
              <MoneyInput id="edit-extra" value={editExtraBonus} onChange={(v) => setEditExtraBonus(v ?? 0)} />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="edit-note">Ghi chú bảng lương</Label>
              <Input id="edit-note" value={editNote} onChange={(e) => setEditNote(e.target.value)} placeholder="VD: Điều chỉnh lương định kỳ" />
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setEditStaff(null)}>Đóng</Button>
            <Button
              type="button"
              disabled={busy || !editStaff}
              onClick={() => {
                if (!editStaff) return
                const id = editStaff.deliveryPersonId
                const name = editStaff.fullName
                void runAction(
                  async () => {
                    await payrollService.updateStaffSalary(id, {
                      baseSalary: editBaseSalary,
                      standardWorkDays: editStdDays,
                      fuelAllowance: editAllowance,
                      payrollMonth: month,
                      extraBonus: editExtraBonus,
                      note: editNote || undefined,
                    })
                    setEditStaff(null)
                  },
                  'Đã cập nhật lương',
                  `Đã lưu thông tin lương mới cho ${name}.`,
                )
              }}
            >
              Lưu thay đổi
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog Chính sách thưởng & quy định (ADMIN ONLY) */}
      <Dialog open={settingsDialog && settingsForm !== null} onOpenChange={setSettingsDialog}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>Chính sách thưởng & quy định bảng lương</DialogTitle>
            <DialogDescription>Tự động áp dụng khi tính bảng lương hàng tháng cho toàn đội.</DialogDescription>
          </DialogHeader>
          {settingsForm ? (
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Thưởng Top 1</Label>
                <MoneyInput value={settingsForm.top1Bonus} onChange={(v) => setSettingsForm({ ...settingsForm, top1Bonus: v ?? 0 })} />
              </div>
              <div className="space-y-1.5">
                <Label>Thưởng Top 2</Label>
                <MoneyInput value={settingsForm.top2Bonus} onChange={(v) => setSettingsForm({ ...settingsForm, top2Bonus: v ?? 0 })} />
              </div>
              <div className="space-y-1.5">
                <Label>Thưởng Top 3</Label>
                <MoneyInput value={settingsForm.top3Bonus} onChange={(v) => setSettingsForm({ ...settingsForm, top3Bonus: v ?? 0 })} />
              </div>
              <div className="space-y-1.5">
                <Label>Thưởng chuyên cần</Label>
                <MoneyInput value={settingsForm.perfectAttendanceBonus} onChange={(v) => setSettingsForm({ ...settingsForm, perfectAttendanceBonus: v ?? 0 })} />
              </div>
              <div className="space-y-1.5">
                <Label>Mốc đơn thưởng KPI</Label>
                <Input type="number" value={settingsForm.kpiOrderThreshold} onChange={(e) => setSettingsForm({ ...settingsForm, kpiOrderThreshold: Number(e.target.value) || 0 })} />
              </div>
              <div className="space-y-1.5">
                <Label>Thưởng / đơn vượt mốc</Label>
                <MoneyInput value={settingsForm.kpiBonusPerOrder} onChange={(v) => setSettingsForm({ ...settingsForm, kpiBonusPerOrder: v ?? 0 })} />
              </div>
              <div className="space-y-1.5">
                <Label>Ngày nghỉ có lương tối đa / tháng</Label>
                <Input type="number" min={0} max={15} value={settingsForm.maxPaidLeaveDays} onChange={(e) => setSettingsForm({ ...settingsForm, maxPaidLeaveDays: Number(e.target.value) || 0 })} />
              </div>
              <div className="space-y-1.5">
                <Label>Số công tối thiểu để ứng lương</Label>
                <Input type="number" min={1} max={31} value={settingsForm.minWorkDaysForAdvance} onChange={(e) => setSettingsForm({ ...settingsForm, minWorkDaysForAdvance: Number(e.target.value) || 7 })} />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label>Trần ứng tối đa (% lương tích lũy)</Label>
                <Input type="number" min={10} max={95} value={settingsForm.maxAdvancePercent} onChange={(e) => setSettingsForm({ ...settingsForm, maxAdvancePercent: Number(e.target.value) || 75 })} />
              </div>
            </div>
          ) : null}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setSettingsDialog(false)}>Hủy</Button>
            <Button
              type="button"
              disabled={busy || !settingsForm}
              onClick={() => {
                if (!settingsForm) return
                void runAction(
                  async () => {
                    await payrollService.updateSettings(settingsForm)
                    setSettingsDialog(false)
                  },
                  'Đã lưu chính sách',
                  'Đã cập nhật chính sách thưởng và quy tắc bảng lương.',
                )
              }}
            >
              Lưu cấu hình
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog Phiếu lương cá nhân (Admin & Manager đều xem & in được) */}
      <Dialog open={payslipStaff !== null} onOpenChange={(o) => !o && setPayslipStaff(null)}>
        <DialogContent data-print-area className="max-w-lg">
          <DialogHeader>
            <DialogTitle>PHIẾU LƯƠNG {formatMonthVi(month).toUpperCase()}</DialogTitle>
            <DialogDescription>Đại lý Gas Gia Huy — {payslipStaff?.fullName}</DialogDescription>
          </DialogHeader>
          {payslipStaff ? (
            <div className="space-y-3 text-sm">
              <div className="rounded-xl border p-3.5 space-y-2">
                <p className="flex justify-between"><span>Ngày công hưởng lương</span><strong className="tabular-nums">{payslipStaff.workedDays} / {payslipStaff.standardWorkDays} công (Phép có lương: {payslipStaff.paidLeaveDays})</strong></p>
                <p className="flex justify-between"><span>Giờ tăng ca</span><strong className="tabular-nums">{payslipStaff.overtimeHours} giờ ({formatVnd(payslipStaff.overtimePay)})</strong></p>
                <p className="flex justify-between"><span>Đơn giao hoàn thành</span><strong className="tabular-nums">{formatQuantity(payslipStaff.completedOrders)} đơn ({formatVnd(payslipStaff.deliveredRevenue)})</strong></p>
                <p className="flex justify-between border-t pt-2"><span>Lương theo ngày công</span><span className="tabular-nums">{formatVnd(payslipStaff.earnedBaseSalary)}</span></p>
                <p className="flex justify-between"><span>Tiền tăng ca & Phụ cấp</span><span className="tabular-nums">{formatVnd(payslipStaff.overtimePay + payslipStaff.allowance)}</span></p>
                <p className="flex justify-between"><span>Thưởng hiệu suất Top {payslipStaff.performanceRank ?? '—'}</span><span className="tabular-nums text-success">+{formatVnd(payslipStaff.rankBonus)}</span></p>
                <p className="flex justify-between"><span>Thưởng KPI, chuyên cần & đề xuất</span><span className="tabular-nums text-success">+{formatVnd(payslipStaff.kpiBonus + payslipStaff.attendanceBonus + payslipStaff.extraBonus)}</span></p>
                <p className="flex justify-between border-t pt-2"><span>Đã ứng lương trong tháng</span><span className="tabular-nums text-destructive">-{formatVnd(payslipStaff.totalAdvance)}</span></p>
                <p className="flex justify-between"><span>Khấu trừ thiếu quỹ & phạt</span><span className="tabular-nums text-destructive">-{formatVnd(payslipStaff.shortageDeduction)}</span></p>
                <p className="flex justify-between border-t pt-2 text-base font-extrabold text-primary">
                  <span>THỰC LĨNH</span>
                  <span className="tabular-nums">{formatVnd(payslipStaff.netSalary)}</span>
                </p>
              </div>
              <div className="grid grid-cols-2 pt-4 text-center text-xs text-muted-foreground">
                <div><p className="font-semibold text-foreground">Người lập phiếu</p><p className="mt-10">(Ký, ghi rõ họ tên)</p></div>
                <div><p className="font-semibold text-foreground">Nhân viên nhận lương</p><p className="mt-10">{payslipStaff.fullName}</p></div>
              </div>
            </div>
          ) : null}
          <DialogFooter className="no-print">
            <Button type="button" variant="outline" onClick={() => setPayslipStaff(null)}>Đóng</Button>
            <Button type="button" onClick={() => window.print()}>
              <Printer className="h-4 w-4" aria-hidden="true" />
              In phiếu lương
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
