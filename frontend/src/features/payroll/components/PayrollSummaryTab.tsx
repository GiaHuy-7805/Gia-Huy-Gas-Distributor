import { Award, Check, CheckCircle2, Gift, Printer, Trophy } from 'lucide-react'
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  cn,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../../../shared/ui'
import { formatQuantity, formatVnd } from '../../../shared/utils/format'
import { formatMonthVi, type PayrollActionRunner } from '../lib/payrollHelpers'
import {
  payrollService,
  type AdjustmentEntry,
  type MonthlyPayrollResponse,
  type StaffPayrollRow,
} from '../services/payrollService'

interface Props {
  data: MonthlyPayrollResponse
  allAdjustments: AdjustmentEntry[]
  isAdmin: boolean
  busy: boolean
  onOpenAdjustment: () => void
  onSelectPayslip: (row: StaffPayrollRow) => void
  onEditSalary: (row: StaffPayrollRow) => void
  runAction: PayrollActionRunner
}

function rankBadge(rank: number | null) {
  if (rank === 1) return <Badge variant="warning" className="gap-1"><Trophy className="h-3 w-3" />Top 1</Badge>
  if (rank === 2) return <Badge variant="info" className="gap-1"><Award className="h-3 w-3" />Top 2</Badge>
  if (rank === 3) return <Badge variant="secondary" className="gap-1"><Award className="h-3 w-3" />Top 3</Badge>
  return null
}

export function PayrollSummaryTab({
  data,
  allAdjustments,
  isAdmin,
  busy,
  onOpenAdjustment,
  onSelectPayslip,
  onEditSalary,
  runAction,
}: Props) {
  return (
    <div className="space-y-4">
      <Card className="overflow-hidden">
        <CardHeader className="flex-row flex-wrap items-center justify-between gap-2 pb-3">
          <div>
            <CardTitle className="text-base">Bảng lương {formatMonthVi(data.month)}</CardTitle>
            <p className="text-xs text-muted-foreground">
              Top 1: {formatVnd(data.settings.top1Bonus)} · Top 2: {formatVnd(data.settings.top2Bonus)} · Top 3: {formatVnd(data.settings.top3Bonus)}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" variant="outline" size="sm" onClick={onOpenAdjustment}>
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
                  <Button type="button" variant="outline" size="sm" onClick={() => onSelectPayslip(row)}>
                    <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                    Phiếu lương
                  </Button>
                  {isAdmin ? (
                    <Button type="button" variant="ghost" size="sm" onClick={() => onEditSalary(row)}>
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
                        <Button type="button" variant="outline" size="sm" onClick={() => onSelectPayslip(row)}>
                          <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                          Phiếu
                        </Button>
                        {isAdmin ? (
                          <Button type="button" variant="ghost" size="sm" onClick={() => onEditSalary(row)}>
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
    </div>
  )
}
