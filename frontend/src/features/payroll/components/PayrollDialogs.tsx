import { DatePicker } from 'antd'
import dayjs, { type Dayjs } from 'dayjs'
import { Printer, Trash2 } from 'lucide-react'
import { MoneyInput } from '../../../shared/components/MoneyInput'
import {
  Button,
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
} from '../../../shared/ui'
import { formatDate, formatQuantity, formatVnd } from '../../../shared/utils/format'
import {
  formatMonthVi,
  SHORTAGE_CATEGORY_LABELS,
  SHORTAGE_RESOLUTION_LABELS,
  type PayrollActionRunner,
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

export interface PayrollDialogsProps {
  data: MonthlyPayrollResponse | null
  month: string
  isAdmin: boolean
  busy: boolean
  runAction: PayrollActionRunner

  calendarModalDate: string | null
  setCalendarModalDate: (v: string | null) => void
  modalLeaves: LeaveSlot[]
  leaveStaffId: string
  setLeaveStaffId: (v: string) => void
  leaveType: 'PAID_LEAVE' | 'UNPAID_LEAVE'
  setLeaveType: (v: 'PAID_LEAVE' | 'UNPAID_LEAVE') => void
  leaveNote: string
  setLeaveNote: (v: string) => void

  adjDialog: boolean
  setAdjDialog: (v: boolean) => void
  adjStaffId: string
  setAdjStaffId: (v: string) => void
  adjKind: AdjustmentKind
  setAdjKind: (v: AdjustmentKind) => void
  adjAmount: number
  setAdjAmount: (v: number) => void
  adjReason: string
  setAdjReason: (v: string) => void

  rulesDialogOpen: boolean
  setRulesDialogOpen: (v: boolean) => void

  advDialog: boolean
  setAdvDialog: (v: boolean) => void
  advStaffId: string
  setAdvStaffId: (v: string) => void
  selectedAdvStaff: StaffPayrollRow | null
  advAmount: number
  setAdvAmount: (v: number) => void
  advDate: string
  setAdvDate: (v: string) => void
  advNote: string
  setAdvNote: (v: string) => void

  shDialog: boolean
  setShDialog: (v: boolean) => void
  shStaffId: string
  setShStaffId: (v: string) => void
  shDate: string
  setShDate: (v: string) => void
  shCategory: ShortageCategory
  setShCategory: (v: ShortageCategory) => void
  shAmount: number
  setShAmount: (v: number) => void
  shResolution: ShortageResolution
  setShResolution: (v: ShortageResolution) => void
  shMonthly: number
  setShMonthly: (v: number) => void
  shNote: string
  setShNote: (v: string) => void

  repayTarget: (ShortageEntry & { staffName: string }) | null
  setRepayTarget: (v: (ShortageEntry & { staffName: string }) | null) => void
  repayAmount: number
  setRepayAmount: (v: number) => void

  editStaff: StaffPayrollRow | null
  setEditStaff: (v: StaffPayrollRow | null) => void
  editBaseSalary: number
  setEditBaseSalary: (v: number) => void
  editStdDays: number
  setEditStdDays: (v: number) => void
  editAllowance: number
  setEditAllowance: (v: number) => void
  editExtraBonus: number
  setEditExtraBonus: (v: number) => void
  editNote: string
  setEditNote: (v: string) => void

  settingsDialog: boolean
  setSettingsDialog: (v: boolean) => void
  settingsForm: BonusSettings | null
  setSettingsForm: (v: BonusSettings | null) => void

  payslipStaff: StaffPayrollRow | null
  setPayslipStaff: (v: StaffPayrollRow | null) => void
}

export function PayrollDialogs(props: PayrollDialogsProps) {
  const {
    data,
    month,
    isAdmin,
    busy,
    runAction,
    calendarModalDate,
    setCalendarModalDate,
    modalLeaves,
    leaveStaffId,
    setLeaveStaffId,
    leaveType,
    setLeaveType,
    leaveNote,
    setLeaveNote,
    adjDialog,
    setAdjDialog,
    adjStaffId,
    setAdjStaffId,
    adjKind,
    setAdjKind,
    adjAmount,
    setAdjAmount,
    adjReason,
    setAdjReason,
    rulesDialogOpen,
    setRulesDialogOpen,
    advDialog,
    setAdvDialog,
    advStaffId,
    setAdvStaffId,
    selectedAdvStaff,
    advAmount,
    setAdvAmount,
    advDate,
    setAdvDate,
    advNote,
    setAdvNote,
    shDialog,
    setShDialog,
    shStaffId,
    setShStaffId,
    shDate,
    setShDate,
    shCategory,
    setShCategory,
    shAmount,
    setShAmount,
    shResolution,
    setShResolution,
    shMonthly,
    setShMonthly,
    shNote,
    setShNote,
    repayTarget,
    setRepayTarget,
    repayAmount,
    setRepayAmount,
    editStaff,
    setEditStaff,
    editBaseSalary,
    setEditBaseSalary,
    editStdDays,
    setEditStdDays,
    editAllowance,
    setEditAllowance,
    editExtraBonus,
    setEditExtraBonus,
    editNote,
    setEditNote,
    settingsDialog,
    setSettingsDialog,
    settingsForm,
    setSettingsForm,
    payslipStaff,
    setPayslipStaff,
  } = props

  return (
    <>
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
              <div className="space-y-1 rounded-xl bg-muted/50 p-3 text-xs">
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

      <Dialog open={payslipStaff !== null} onOpenChange={(o) => !o && setPayslipStaff(null)}>
        <DialogContent data-print-area className="max-w-lg">
          <DialogHeader>
            <DialogTitle>PHIẾU LƯƠNG {formatMonthVi(month).toUpperCase()}</DialogTitle>
            <DialogDescription>Đại lý Gas Gia Huy — {payslipStaff?.fullName}</DialogDescription>
          </DialogHeader>
          {payslipStaff ? (
            <div className="space-y-3 text-sm">
              <div className="space-y-2 rounded-xl border p-3.5">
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
    </>
  )
}
