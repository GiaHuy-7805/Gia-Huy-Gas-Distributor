import { Calendar, Search, SlidersHorizontal, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { FilterChip } from '../../../shared/components/FilterChip'
import { Badge, Button, Input, Label, Select, SelectContent, SelectItem, SelectTrigger, SelectValue, STATUS_LABELS } from '../../../shared/ui'
import { addDaysIso } from '../../../shared/utils/date'
import { getVietnamDateKey } from '../../../shared/utils/format'
import { SHELL_STATUS_LABELS } from '../lib/labels'
import { ORDER_SHELL_STATUSES, ORDER_STATUSES, type OrderFilterOptions, type OrderListQuery } from '../types'

const ALL = '__all__'

interface OrderFiltersProps {
  query: OrderListQuery
  options: OrderFilterOptions | null
  showShipperFilter: boolean
  onChange: (patch: Partial<OrderListQuery>) => void
  onClear: () => void
  showCancelled: boolean
  activeCount: number
}

interface FilterSelectProps {
  id: string
  label: string
  value: string
  placeholder: string
  items: readonly { value: string; label: string }[]
  onChange: (value: string) => void
}

function FilterSelect({ id, label, value, placeholder, items, onChange }: FilterSelectProps) {
  return (
    <div className="space-y-1">
      <Label htmlFor={id} className="text-xs font-medium text-muted-foreground">{label}</Label>
      <Select value={value || ALL} onValueChange={(next) => onChange(next === ALL ? '' : next)}>
        <SelectTrigger id={id}><SelectValue placeholder={placeholder} /></SelectTrigger>
        <SelectContent>
          <SelectItem value={ALL}>{placeholder}</SelectItem>
          {items.map((item) => <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>)}
        </SelectContent>
      </Select>
    </div>
  )
}

export function OrderFilters({ query, options, showShipperFilter, onChange, onClear, showCancelled, activeCount }: OrderFiltersProps) {
  const [searchText, setSearchText] = useState(query.q)
  const extraActiveCount = (query.status ? 1 : 0) + (query.shellStatus ? 1 : 0) + (query.shipperId ? 1 : 0)
  const [showAdvanced, setShowAdvanced] = useState(() => extraActiveCount > 0)

  useEffect(() => setSearchText(query.q), [query.q])
  useEffect(() => {
    if (searchText.trim() === query.q) return
    const timer = setTimeout(() => onChange({ q: searchText.trim() }), 300)
    return () => clearTimeout(timer)
  }, [searchText, query.q, onChange])

  const shipperItems = (list: OrderFilterOptions['shippers'] | undefined) =>
    (list ?? []).map((person) => ({ value: person.id, label: person.status === 'DA_NGHI' ? `${person.fullName} (đã nghỉ)` : person.fullName }))

  const today = getVietnamDateKey()
  const last7From = addDaysIso(today, -6)
  const monthStart = `${today.slice(0, 8)}01`
  const isTodayRange = query.dateFrom === today && query.dateTo === today
  const is7DaysRange = query.dateFrom === last7From && query.dateTo === today
  const isMonthRange = query.dateFrom === monthStart && query.dateTo === today

  return (
    <form role="search" aria-label="Bộ lọc đơn hàng" onSubmit={(event) => event.preventDefault()} className="space-y-3 bg-muted/20 p-3.5">
      {/* Hàng 1 gọn: Tìm kiếm + Từ ngày/Đến ngày cạnh nhau trên mobile + Nút mở Lọc thêm */}
      <div className="grid grid-cols-2 gap-2.5 md:grid-cols-12">
        <div className="col-span-2 space-y-1 md:col-span-5">
          <Label htmlFor="order-search" className="text-xs font-medium text-muted-foreground">Tìm kiếm</Label>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <Input
              id="order-search"
              type="search"
              value={searchText}
              onChange={(event) => setSearchText(event.target.value)}
              placeholder="Mã đơn, tên khách hoặc SĐT..."
              className="pl-9"
              autoComplete="off"
            />
          </div>
        </div>
        <div className="space-y-1 md:col-span-2">
          <Label htmlFor="order-date-from" className="text-xs font-medium text-muted-foreground">Từ ngày</Label>
          <Input id="order-date-from" type="date" value={query.dateFrom} max={query.dateTo || undefined} onChange={(event) => onChange({ dateFrom: event.target.value })} />
        </div>
        <div className="space-y-1 md:col-span-2">
          <Label htmlFor="order-date-to" className="text-xs font-medium text-muted-foreground">Đến ngày</Label>
          <Input id="order-date-to" type="date" value={query.dateTo} min={query.dateFrom || undefined} onChange={(event) => onChange({ dateTo: event.target.value })} />
        </div>
        <div className="col-span-2 flex items-end gap-2 md:col-span-3">
          <Button
            type="button"
            variant={showAdvanced || extraActiveCount > 0 ? 'secondary' : 'outline'}
            onClick={() => setShowAdvanced((v) => !v)}
            className="w-full"
            aria-expanded={showAdvanced}
          >
            <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
            Lọc thêm
            {extraActiveCount > 0 ? <Badge variant="info" className="ml-1 px-1.5 py-0 text-[11px]">{extraActiveCount}</Badge> : null}
          </Button>
          {activeCount > 0 ? (
            <Button type="button" variant="ghost" size="icon" onClick={onClear} title="Xóa bộ lọc" aria-label="Xóa bộ lọc">
              <X className="h-4 w-4" aria-hidden="true" />
            </Button>
          ) : null}
        </div>
      </div>

      {/* Thanh chọn nhanh 1 chạm */}
      <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Lọc nhanh đơn hàng">
        <Calendar className="mr-0.5 h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
        <FilterChip pressed={isTodayRange} onClick={() => onChange({ dateFrom: today, dateTo: today })}>
          Hôm nay
        </FilterChip>
        <FilterChip pressed={is7DaysRange} onClick={() => onChange({ dateFrom: last7From, dateTo: today })}>
          7 ngày qua
        </FilterChip>
        <FilterChip pressed={isMonthRange} onClick={() => onChange({ dateFrom: monthStart, dateTo: today })}>
          Tháng này
        </FilterChip>
        <span aria-hidden="true" className="mx-1 hidden h-4 w-px bg-border sm:inline-block" />
        <FilterChip pressed={query.status === 'NHAP'} onClick={() => onChange({ status: query.status === 'NHAP' ? '' : 'NHAP' })}>
          Chờ xác nhận
        </FilterChip>
        <FilterChip pressed={query.status === 'HOAN_THANH'} onClick={() => onChange({ status: query.status === 'HOAN_THANH' ? '' : 'HOAN_THANH' })}>
          Hoàn thành
        </FilterChip>
      </div>

      {/* Bộ lọc mở rộng: chỉ hiện khi cần để tránh rối mắt */}
      {showAdvanced ? (
        <div className="grid gap-2.5 border-t pt-3 sm:grid-cols-3">
          <FilterSelect
            id="order-status"
            label="Trạng thái đơn"
            value={query.status}
            placeholder="Tất cả trạng thái"
            items={ORDER_STATUSES.filter((status) => showCancelled || status !== 'HUY').map((status) => ({ value: status, label: STATUS_LABELS[status] }))}
            onChange={(value) => onChange({ status: value as OrderListQuery['status'] })}
          />
          <FilterSelect
            id="order-shell"
            label="Tình trạng vỏ"
            value={query.shellStatus}
            placeholder="Tất cả tình trạng vỏ"
            items={ORDER_SHELL_STATUSES.map((status) => ({ value: status, label: SHELL_STATUS_LABELS[status] }))}
            onChange={(value) => onChange({ shellStatus: value as OrderListQuery['shellStatus'] })}
          />
          {showShipperFilter ? (
            <FilterSelect
              id="order-shipper"
              label="Người giao hàng"
              value={query.shipperId}
              placeholder="Tất cả người giao"
              items={shipperItems(options?.shippers)}
              onChange={(value) => onChange({ shipperId: value })}
            />
          ) : null}
        </div>
      ) : null}
    </form>
  )
}
