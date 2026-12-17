import { Banknote, Container, Landmark, TriangleAlert, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { Card, CardContent, CardHeader, CardTitle, StatusBadge } from '../../../shared/ui'
import { formatDate, formatDateTime, formatVnd } from '../../../shared/utils/format'
import type { CustomerCapabilities } from '../permissions'
import { formatPhone, GROUP_LABELS, SHELL_CASE_HINTS, SHELL_CONDITION_LABELS, SHELL_STATUS_LABELS, suggestShellCase } from '../rules'
import type { CustomerDetail } from '../types'

function Kpi({ icon: Icon, label, value, note, tone }: { icon: LucideIcon; label: string; value: ReactNode; note?: ReactNode; tone?: 'danger' | 'warning' }) {
  const toneClass = tone === 'danger' ? 'bg-destructive/10 text-destructive' : tone === 'warning' ? 'bg-warning-soft text-warning' : 'bg-primary/10 text-primary'
  return (
    <Card>
      <CardContent className="flex items-start gap-3 p-4">
        <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${toneClass}`}>
          <Icon className="h-5 w-5" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{label}</p>
          <p className="text-xl font-bold tabular-nums">{value}</p>
          {note ? <p className="mt-0.5 text-xs text-muted-foreground">{note}</p> : null}
        </div>
      </CardContent>
    </Card>
  )
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid gap-1 py-2 sm:grid-cols-[10rem_1fr] sm:gap-4">
      <dt className="text-sm font-semibold text-muted-foreground">{label}</dt>
      <dd className="min-w-0 break-words text-sm">{children}</dd>
    </div>
  )
}

export function CustomerOverview({ customer, capabilities }: { customer: CustomerDetail; capabilities: CustomerCapabilities }) {
  const { credit } = customer
  const remainingCredit = credit.creditLimit - customer.totalDebt
  const overLimit = credit.allowCredit && remainingCredit < 0
  const earliestShell = customer.shellDebts
    .filter((item) => item.status === 'CHUA_THU_HOI')
    .map((item) => item.since)
    .sort()[0]
  const declaration = customer.shellDeclaration

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {capabilities.canViewDebts ? (
          <>
            <Kpi
              icon={Banknote}
              label="Tổng nợ"
              value={formatVnd(customer.totalDebt)}
              tone={overLimit ? 'danger' : undefined}
              note={!credit.allowCredit ? 'Khách không được ghi nợ' : overLimit ? `Vượt hạn mức ${formatVnd(-remainingCredit)}` : `Còn được nợ ${formatVnd(remainingCredit)} / hạn mức ${formatVnd(credit.creditLimit)}`}
            />
            <Kpi icon={TriangleAlert} label="Nợ quá hạn" value={formatVnd(customer.overdueDebt)} tone={customer.overdueDebt > 0 ? 'danger' : undefined} note={customer.overdueDebt > 0 ? 'Cần nhắc thu' : 'Không có khoản quá hạn'} />
          </>
        ) : null}
        {capabilities.canViewShells ? (
          <>
            <Kpi icon={Container} label="Vỏ đang mượn" value={`${customer.shellBorrowedCount} vỏ`} tone={customer.shellBorrowedCount > 0 ? 'warning' : undefined} note={earliestShell ? `Từ ngày ${formatDate(earliestShell)}` : 'Không nợ vỏ'} />
            <Kpi icon={Landmark} label="Cọc vỏ đang giữ" value={formatVnd(customer.depositHeld)} note="Khoản phải hoàn, không phải doanh thu" />
          </>
        ) : null}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Thông tin</CardTitle></CardHeader>
          <CardContent>
            <dl className="divide-y">
              <Row label="Nhóm khách">{GROUP_LABELS[customer.group]}</Row>
              <Row label="Điện thoại">{formatPhone(customer.phone)}</Row>
              {customer.group === 'QUAN' ? <Row label="Người liên hệ">{customer.contactPerson || '—'}</Row> : null}
              <Row label="Địa chỉ">{customer.address || '—'}</Row>
              <Row label="Ghi chú">{customer.note || '—'}</Row>
              <Row label="Tạo lúc">{formatDateTime(customer.createdAt)}</Row>
              <Row label="Cập nhật">{formatDateTime(customer.updatedAt)}</Row>
            </dl>
          </CardContent>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader><CardTitle>Điều khoản công nợ</CardTitle></CardHeader>
            <CardContent>
              <dl className="divide-y">
                <Row label="Ghi nợ">{credit.allowCredit ? 'Được phép' : 'Không cho nợ'}</Row>
                {credit.allowCredit ? <Row label="Hạn mức nợ">{formatVnd(credit.creditLimit)}</Row> : null}
                {credit.allowCredit && customer.group === 'LE' ? <Row label="Kỳ thu nợ">{credit.collectionPeriodDays} ngày (tối đa 30)</Row> : null}
                {credit.allowCredit && customer.group === 'QUAN' ? <Row label="Hạn thanh toán/đơn">{credit.paymentDueDays} ngày</Row> : null}
              </dl>
            </CardContent>
          </Card>

          {declaration ? (
            <Card>
              <CardHeader><CardTitle>Vỏ ghi nhận khi tạo khách</CardTitle></CardHeader>
              <CardContent className="space-y-2">
                <dl className="divide-y">
                  <Row label="Khách khai báo">{SHELL_STATUS_LABELS[declaration.status]}{declaration.quantity > 0 ? ` · ${declaration.quantity} vỏ` : ''}</Row>
                  {declaration.condition ? (
                    <Row label="Tình trạng">
                      {SHELL_CONDITION_LABELS[declaration.condition]}
                      {declaration.inspected ? ' (nhân viên đã kiểm tra)' : ''}
                    </Row>
                  ) : null}
                  {declaration.note ? <Row label="Ghi chú">{declaration.note}</Row> : null}
                </dl>
                <p className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                  <StatusBadge status={suggestShellCase(declaration)} showDescription />
                  {SHELL_CASE_HINTS[suggestShellCase(declaration)]}
                </p>
                <p className="text-xs text-muted-foreground">Đây là thông tin ghi nhận ban đầu; vỏ chỉ vào kho khi đơn hoàn thành (BR-17).</p>
              </CardContent>
            </Card>
          ) : null}
        </div>
      </div>
    </div>
  )
}
