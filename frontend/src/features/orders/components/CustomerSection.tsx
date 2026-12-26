import { History, Loader2, Phone, Repeat2, UserRound } from 'lucide-react'
import { useCallback, useId, useState } from 'react'
import { SearchPicker } from '../../../shared/components/SearchPicker'
import { useAsyncSearch } from '../../../shared/hooks/useAsyncSearch'
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, StatusBadge } from '../../../shared/ui'
import { formatVnd } from '../../../shared/utils/format'
import { QuickCustomerForm } from './QuickCustomerForm'
import { orderService } from '../services/orderService'
import type { Customer } from '../types'

interface CustomerSectionProps {
  customer: Customer | null
  onSelect: (customer: Customer) => void
  onClear: () => void
  onRepeatLastOrder?: () => void
  repeatingLastOrder?: boolean
  repeatHint?: string | null
  error?: string
}

export function CustomerSection({ customer, onSelect, onClear, onRepeatLastOrder, repeatingLastOrder, repeatHint, error }: CustomerSectionProps) {
  const id = useId()
  const errorId = error && !customer ? id : undefined
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle>1. Khách hàng</CardTitle>
      </CardHeader>
      <CardContent>
        {customer ? (
          <SelectedCustomer
            customer={customer}
            onClear={onClear}
            onRepeatLastOrder={onRepeatLastOrder}
            repeatingLastOrder={repeatingLastOrder}
            repeatHint={repeatHint}
          />
        ) : (
          <CustomerSearch onSelect={onSelect} errorId={errorId} />
        )}
        {errorId ? <p id={errorId} role="alert" className="mt-2 text-sm font-medium text-destructive">{error}</p> : null}
      </CardContent>
    </Card>
  )
}

function CustomerSearch({ onSelect, errorId }: { onSelect: (customer: Customer) => void; errorId?: string }) {
  const [query, setQuery] = useState('')
  const search = useCallback((value: string) => orderService.searchCustomers(value), [])
  const { results, loading, error } = useAsyncSearch(search, query)
  const [creating, setCreating] = useState(false)

  if (creating) return <QuickCustomerForm initialName={query.trim()} onCreated={onSelect} onCancel={() => setCreating(false)} />

  return (
    <SearchPicker<Customer>
      label="Tìm khách hàng"
      errorId={errorId}
      placeholder="Gõ mã KH, tên hoặc số điện thoại…"
      query={query}
      onQueryChange={setQuery}
      results={results}
      loading={loading}
      error={error}
      getKey={(item) => item.id}
      onSelect={onSelect}
      emptyMessage="Không tìm thấy khách phù hợp."
      footer={
        <button type="button" className="font-semibold text-primary" onMouseDown={(event) => event.preventDefault()} onClick={() => setCreating(true)}>
          + Tạo khách mới
        </button>
      }
      renderItem={(item) => (
        <div className="flex items-center gap-3">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-secondary text-secondary-foreground">
            <UserRound className="h-4 w-4" aria-hidden="true" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate font-semibold">{item.name}</span>
            <span className="block truncate text-xs text-muted-foreground">{item.code} · {item.phone}</span>
          </span>
          <span className="flex shrink-0 items-center gap-1.5">
            {item.isNew ? <Badge variant="info">Mới</Badge> : null}
            <StatusBadge status={item.group} />
          </span>
        </div>
      )}
    />
  )
}

function SelectedCustomer({
  customer,
  onClear,
  onRepeatLastOrder,
  repeatingLastOrder,
  repeatHint,
}: {
  customer: Customer
  onClear: () => void
  onRepeatLastOrder?: () => void
  repeatingLastOrder?: boolean
  repeatHint?: string | null
}) {
  const isWalkIn = customer.group === 'VANG_LAI'
  const isMonthly = !isWalkIn && customer.debtMode === 'THEO_KY'

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
          <UserRound className="h-5 w-5" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h4 className="text-base font-bold">{customer.name}</h4>
            <StatusBadge status={customer.group} showDescription />
            {customer.isNew ? <Badge variant="info">Khách mới</Badge> : null}
          </div>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-3 text-sm text-muted-foreground">
            <span className="font-mono text-xs font-semibold text-primary/80">{customer.code}</span>
            <span className="inline-flex items-center gap-1 tabular-nums"><Phone className="h-3.5 w-3.5" aria-hidden="true" />{customer.phone}</span>
            {customer.address ? <span>{customer.address}</span> : null}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {onRepeatLastOrder && !customer.isNew ? (
            <Button type="button" variant="secondary" size="sm" disabled={repeatingLastOrder} onClick={onRepeatLastOrder}>
              {repeatingLastOrder ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : <History className="h-3.5 w-3.5" aria-hidden="true" />}
              Đặt lại đơn gần nhất
            </Button>
          ) : null}
          <Button type="button" variant="outline" size="sm" onClick={onClear}>
            <Repeat2 className="h-3.5 w-3.5" aria-hidden="true" /> Đổi khách
          </Button>
        </div>
      </div>

      {repeatHint ? (
        <p role="status" className="text-xs font-medium text-primary">
          {repeatHint}
        </p>
      ) : null}

      <dl className="grid grid-cols-2 gap-3 rounded-lg bg-muted/50 p-3 text-sm sm:grid-cols-4">
        <Stat label="Công nợ hiện tại" value={formatVnd(customer.currentDebt)} tone={customer.currentDebt > 0 ? 'warning' : undefined} />
        <Stat label="Vỏ đang mượn" value={isWalkIn ? 'Không mượn vỏ' : `${customer.borrowedContainers} vỏ`} tone={customer.borrowedContainers > 0 ? 'warning' : undefined} />
        <Stat
          label="Ngưỡng đơn nợ"
          value={isWalkIn ? 'Không ghi nợ' : `${customer.concurrentDebtThreshold ?? 1} đơn đồng thời`}
          hint={isWalkIn ? 'Thu đủ tiền khi giao' : 'Tự động tăng khi trả đúng hạn'}
        />
        <Stat
          label="Chế độ công nợ"
          value={isWalkIn ? 'Thanh toán ngay' : isMonthly ? 'Theo kỳ tháng' : 'Theo từng đơn'}
          hint={isMonthly ? 'Chốt hạn cuối tháng' : isWalkIn ? undefined : 'Hẹn ngày theo từng đơn'}
        />
      </dl>
    </div>
  )
}

function Stat({ label, value, hint, tone }: { label: string; value: string; hint?: string; tone?: 'warning' | 'destructive' }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className={tone === 'destructive' ? 'font-bold text-destructive' : tone === 'warning' ? 'font-bold text-warning' : 'font-bold'}>
        {value}
      </dd>
      {hint ? <dd className="text-xs text-muted-foreground">{hint}</dd> : null}
    </div>
  )
}
