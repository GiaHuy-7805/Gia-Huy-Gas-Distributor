import { Phone, Repeat2, UserRound } from 'lucide-react'
import { useCallback, useState } from 'react'
import { SearchPicker } from '../../../shared/components/SearchPicker'
import { useAsyncSearch } from '../../../shared/hooks/useAsyncSearch'
import { Badge, Button, Card, CardContent, CardDescription, CardHeader, CardTitle, StatusBadge } from '../../../shared/ui'
import { formatVnd } from '../../../shared/utils/format'
import { orderService } from '../services/orderService'
import type { Customer } from '../types'

interface CustomerSectionProps {
  customer: Customer | null
  onSelect: (customer: Customer) => void
  onClear: () => void
}

export function CustomerSection({ customer, onSelect, onClear }: CustomerSectionProps) {
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle>1. Khách hàng</CardTitle>
        <CardDescription>Tìm theo mã, tên hoặc số điện thoại. Nhóm khách quyết định cách tính giá và thu nợ.</CardDescription>
      </CardHeader>
      <CardContent>
        {customer ? <SelectedCustomer customer={customer} onClear={onClear} /> : <CustomerSearch onSelect={onSelect} />}
      </CardContent>
    </Card>
  )
}

function CustomerSearch({ onSelect }: { onSelect: (customer: Customer) => void }) {
  const [query, setQuery] = useState('')
  const search = useCallback((value: string) => orderService.searchCustomers(value), [])
  const { results, loading, error } = useAsyncSearch(search, query)

  return (
    <SearchPicker<Customer>
      label="Tìm khách hàng"
      placeholder="Gõ mã KH, tên hoặc số điện thoại…"
      query={query}
      onQueryChange={setQuery}
      results={results}
      loading={loading}
      error={error}
      getKey={(item) => item.id}
      onSelect={onSelect}
      emptyMessage="Không tìm thấy khách phù hợp."
      helperText={query.trim() === '' ? 'Bấm vào ô để xem khách gần đây.' : undefined}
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

function SelectedCustomer({ customer, onClear }: { customer: Customer; onClear: () => void }) {
  const available = customer.creditLimit - customer.currentDebt
  const overLimit = customer.allowCredit && available < 0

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
            <span>{customer.code}</span>
            <span className="inline-flex items-center gap-1"><Phone className="h-3.5 w-3.5" aria-hidden="true" />{customer.phone}</span>
            {customer.address ? <span>{customer.address}</span> : null}
          </p>
        </div>
        <Button type="button" variant="outline" size="sm" onClick={onClear}>
          <Repeat2 className="h-4 w-4" aria-hidden="true" /> Đổi khách
        </Button>
      </div>

      <dl className="grid grid-cols-2 gap-3 rounded-lg bg-muted/60 p-3 text-sm sm:grid-cols-3 xl:grid-cols-5">
        <Stat label="Công nợ hiện tại" value={formatVnd(customer.currentDebt)} tone={customer.currentDebt > 0 ? 'warning' : undefined} />
        <Stat
          label="Hạn mức nợ"
          value={customer.allowCredit ? formatVnd(customer.creditLimit) : 'Không cho nợ'}
          hint={customer.allowCredit ? (overLimit ? `Đã vượt ${formatVnd(-available)}` : `Còn được nợ ${formatVnd(available)}`) : undefined}
          tone={!customer.allowCredit || overLimit ? 'destructive' : undefined}
        />
        <Stat label="Vỏ đang mượn" value={`${customer.borrowedContainers} vỏ`} tone={customer.borrowedContainers > 0 ? 'warning' : undefined} />
        <Stat label="Tiền cọc vỏ đang giữ" value={formatVnd(customer.depositHeld)} hint="Khoản phải hoàn" />
        <Stat
          label="Thu nợ"
          value={customer.group === 'LE' ? 'Theo kỳ' : 'Theo từng đơn'}
          hint={
            customer.group === 'LE'
              ? customer.debtPeriodDays ? `Kỳ ${customer.debtPeriodDays} ngày` : undefined
              : customer.paymentTermDays ? `Hạn ${customer.paymentTermDays} ngày/đơn` : undefined
          }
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
