import { LeftOutlined, RightOutlined } from '@ant-design/icons'
import { Button as AntButton, DatePicker, Space } from 'antd'
import dayjs, { type Dayjs } from 'dayjs'
import { Save } from 'lucide-react'
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  cn,
  Input,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../../../shared/ui'
import { formatDate } from '../../../shared/utils/format'
import {
  currentMonthKey,
  shiftDate,
  type DailyDraftRow,
  type PayrollActionRunner,
} from '../lib/payrollHelpers'
import {
  payrollService,
  type MonthlyPayrollResponse,
  type StaffPayrollRow,
  type UpsertAttendancePayload,
} from '../services/payrollService'

interface Props {
  data: MonthlyPayrollResponse
  month: string
  today: string
  effectiveDay: string
  busy: boolean
  onSelectDay: (day: string, syncMonth?: string) => void
  onOpenLeavesTab: () => void
  getDailyDraft: (row: StaffPayrollRow) => DailyDraftRow
  updateDailyDraft: (row: StaffPayrollRow, patch: Partial<DailyDraftRow>) => void
  runAction: PayrollActionRunner
}

const ATTENDANCE_OPTIONS = [
  { id: 'FULL', label: 'Đủ công' },
  { id: 'HALF', label: 'Nửa ngày' },
  { id: 'UNPAID_LEAVE', label: 'Nghỉ' },
] as const

export function AttendanceTab({
  data,
  month,
  today,
  effectiveDay,
  busy,
  onSelectDay,
  onOpenLeavesTab,
  getDailyDraft,
  updateDailyDraft,
  runAction,
}: Props) {
  const handlePickDay = (nextDay: string) => {
    const m = nextDay.slice(0, 7)
    onSelectDay(nextDay, m !== month ? m : undefined)
  }

  return (
    <Card className="overflow-hidden">
      <CardHeader className="flex-row flex-wrap items-center justify-between gap-3 pb-3">
        <div className="flex flex-wrap items-center gap-2">
          <CardTitle className="text-base">Chấm công ngày</CardTitle>
          <Space.Compact size="middle">
            <AntButton
              icon={<LeftOutlined />}
              aria-label="Ngày trước"
              onClick={() => handlePickDay(shiftDate(effectiveDay, -1))}
            />
            <DatePicker
              aria-label="Chọn ngày chấm công"
              value={dayjs(effectiveDay)}
              allowClear={false}
              format="DD/MM/YYYY"
              onChange={(value: Dayjs | null) => {
                if (value) handlePickDay(value.format('YYYY-MM-DD'))
              }}
              style={{ width: 142 }}
            />
            <AntButton
              icon={<RightOutlined />}
              aria-label="Ngày sau"
              onClick={() => handlePickDay(shiftDate(effectiveDay, 1))}
            />
          </Space.Compact>
          {effectiveDay !== today ? (
            <AntButton
              type="text"
              size="small"
              onClick={() => onSelectDay(today, currentMonthKey())}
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
                    <Button type="button" variant="ghost" size="sm" className="h-7 shrink-0 px-2 text-xs" onClick={onOpenLeavesTab}>
                      Xem lịch
                    </Button>
                  </div>
                ) : (
                  <>
                    <div className="grid grid-cols-3 gap-1 rounded-xl bg-muted/70 p-1">
                      {ATTENDANCE_OPTIONS.map((opt) => (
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
                          <Button type="button" variant="ghost" size="sm" className="h-7 px-2 text-xs" onClick={onOpenLeavesTab}>
                            Xem lịch
                          </Button>
                        </div>
                      ) : (
                        <div className="inline-flex rounded-xl bg-muted/70 p-1">
                          {ATTENDANCE_OPTIONS.map((opt) => (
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
  )
}
