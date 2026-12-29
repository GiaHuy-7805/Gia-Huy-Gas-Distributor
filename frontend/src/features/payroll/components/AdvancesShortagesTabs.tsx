import { Banknote, Plus, ShieldAlert } from 'lucide-react'
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../../../shared/ui'
import { formatDate, formatVnd } from '../../../shared/utils/format'
import {
  formatMonthVi,
  SHORTAGE_CATEGORY_LABELS,
  SHORTAGE_RESOLUTION_LABELS,
} from '../lib/payrollHelpers'
import type { AdvanceEntry, MonthlyPayrollResponse, ShortageEntry } from '../services/payrollService'

interface AdvancesTabProps {
  data: MonthlyPayrollResponse
  allAdvances: Array<AdvanceEntry & { staffName: string }>
  onOpenAdvanceDialog: () => void
}

export function AdvancesTab({ data, allAdvances, onOpenAdvanceDialog }: AdvancesTabProps) {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">Theo dõi hạn mức và lịch sử ứng lương tháng {data.month}.</p>
        <Button type="button" onClick={onOpenAdvanceDialog}>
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
    </div>
  )
}

interface ShortagesTabProps {
  data: MonthlyPayrollResponse
  allShortages: Array<ShortageEntry & { staffName: string }>
  onOpenShortageDialog: () => void
  onSelectRepay: (sh: ShortageEntry & { staffName: string }, remaining: number) => void
}

export function ShortagesTab({
  data,
  allShortages,
  onOpenShortageDialog,
  onSelectRepay,
}: ShortagesTabProps) {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">Quản lý khoản thiếu quỹ, mất tiền giao hàng hoặc đền vỏ bình.</p>
        <Button type="button" variant="destructive" onClick={onOpenShortageDialog}>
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
                          <Button type="button" size="sm" variant="outline" onClick={() => onSelectRepay(sh, rem)}>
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
    </div>
  )
}
