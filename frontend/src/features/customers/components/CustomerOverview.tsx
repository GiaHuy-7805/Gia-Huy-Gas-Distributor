import { Banknote, Container, TriangleAlert, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '../../../shared/ui'
import { formatDate, formatDateTime, formatVnd } from '../../../shared/utils/format'
import { getOrderStore } from '../../orders/mocks/orderStore'
import type { CustomerCapabilities } from '../permissions'
import { formatPhone, GROUP_LABELS } from '../rules'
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
  const globalLimit = getOrderStore().config.defaultDebtLimit ?? 1_000_000
  const remainingCredit = globalLimit - customer.totalDebt
  const overLimit = credit.allowCredit && remainingCredit < 0
  const earliestShell = customer.shellDebts
    .filter((item) => item.outstandingQuantity > 0)
    .map((item) => item.since)
    .sort()[0]
  const debtMode = customer.debtMode ?? credit.debtMode ?? 'TUNG_DON'

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {capabilities.canViewDebts ? (
          <>
            <Kpi
              icon={Banknote}
              label="Tổng nợ"
              value={formatVnd(customer.totalDebt)}
              tone={overLimit ? 'danger' : undefined}
              note={!credit.allowCredit ? 'Khách không được ghi nợ' : overLimit ? `Vượt hạn mức chung ${formatVnd(-remainingCredit)}` : `Hạn mức chung ${formatVnd(globalLimit)}`}
            />
            <Kpi icon={TriangleAlert} label="Nợ quá hạn" value={formatVnd(customer.overdueDebt)} tone={customer.overdueDebt > 0 ? 'danger' : undefined} note={customer.overdueDebt > 0 ? 'Cần nhắc thu' : 'Không có khoản quá hạn'} />
          </>
        ) : null}
        {capabilities.canViewShells ? (
          <Kpi icon={Container} label="Vỏ đang mượn" value={`${customer.shellBorrowedCount} vỏ`} tone={customer.shellBorrowedCount > 0 ? 'warning' : undefined} note={customer.group === 'VANG_LAI' ? 'Khách vãng lai không được nợ vỏ' : earliestShell ? `Từ ngày ${formatDate(earliestShell)}` : 'Không nợ vỏ'} />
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
                {credit.allowCredit ? <Row label="Chế độ nợ">{debtMode === 'THEO_KY' ? 'Theo kỳ tháng (hạn cuối tháng)' : 'Theo từng đơn'}</Row> : null}
                {credit.allowCredit ? <Row label="Hạn mức chung">{formatVnd(globalLimit)}</Row> : null}
                {credit.allowCredit ? <Row label="Ngưỡng số đơn nợ">{customer.concurrentDebtThreshold ?? 1} đơn đồng thời</Row> : null}
              </dl>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
