import { Search, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Button, Input, Label, Select, SelectContent, SelectItem, SelectTrigger, SelectValue, STATUS_LABELS } from '../../../shared/ui'
import { SHELL_STATUS_LABELS } from '../lib/labels'
import { ORDER_SHELL_STATUSES, ORDER_STATUSES, PAYMENT_STATUSES, type OrderFilterOptions, type OrderListQuery } from '../types'

const ALL = '__all__'

interface OrderFiltersProps {
  query: OrderListQuery
  options: OrderFilterOptions | null
  /** SHIPPER chỉ xem đơn của mình nên không cần lọc theo người giao. */
  showShipperFilter: boolean
  /** Hiện nhãn "Đã nghỉ" cạnh nhân viên nghỉ việc (BR-26). */
  onChange: (patch: Partial<OrderListQuery>) => void
  onClear: () => void
  showCancelled: boolean
  /** Số bộ lọc người dùng tự đặt (ngày mặc định hôm nay không tính). */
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
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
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
  // Ô tìm kiếm giữ giá trị riêng và chỉ cập nhật URL sau khi ngừng gõ, để không tải lại sau mỗi phím.
  const [searchText, setSearchText] = useState(query.q)

  useEffect(() => setSearchText(query.q), [query.q])
  useEffect(() => {
    if (searchText.trim() === query.q) return
    const timer = setTimeout(() => onChange({ q: searchText.trim() }), 300)
    return () => clearTimeout(timer)
  }, [searchText, query.q, onChange])

  const staffItems = (list: OrderFilterOptions['sellers'] | undefined) =>
    (list ?? []).map((staff) => ({ value: staff.id, label: staff.employmentEnded ? `${staff.fullName} (đã nghỉ)` : staff.fullName }))
  const shipperItems = (list: OrderFilterOptions['shippers'] | undefined) =>
    (list ?? []).map((person) => ({ value: person.id, label: person.status === 'DA_NGHI' ? `${person.fullName} (đã nghỉ)` : person.fullName }))

  return (
    <form role="search" aria-label="Bộ lọc đơn hàng" onSubmit={(event) => event.preventDefault()} className="space-y-3 p-4">
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        <div className="space-y-1.5 md:col-span-2">
          <Label htmlFor="order-search">Tìm kiếm</Label>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <Input
              id="order-search"
              type="search"
              value={searchText}
              onChange={(event) => setSearchText(event.target.value)}
              placeholder="Mã đơn, tên khách hàng hoặc số điện thoại"
              className="pl-9"
              autoComplete="off"
            />
          </div>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="order-date-from">Từ ngày</Label>
          <Input id="order-date-from" type="date" value={query.dateFrom} max={query.dateTo || undefined} onChange={(event) => onChange({ dateFrom: event.target.value })} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="order-date-to">Đến ngày</Label>
          <Input id="order-date-to" type="date" value={query.dateTo} min={query.dateFrom || undefined} onChange={(event) => onChange({ dateTo: event.target.value })} />
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <FilterSelect id="order-shell" label="Vỏ" value={query.shellStatus} placeholder="Tất cả tình trạng vỏ"
          items={ORDER_SHELL_STATUSES.map((status) => ({ value: status, label: SHELL_STATUS_LABELS[status] }))}
          onChange={(value) => onChange({ shellStatus: value as OrderListQuery['shellStatus'] })} />
        <FilterSelect id="order-status" label="Trạng thái đơn" value={query.status} placeholder="Tất cả trạng thái"
          items={ORDER_STATUSES.filter((status) => showCancelled || status !== 'HUY').map((status) => ({ value: status, label: STATUS_LABELS[status] }))}
          onChange={(value) => onChange({ status: value as OrderListQuery['status'] })} />
        <FilterSelect id="order-payment" label="Thanh toán" value={query.paymentStatus} placeholder="Tất cả thanh toán"
          items={PAYMENT_STATUSES.map((status) => ({ value: status, label: STATUS_LABELS[status] }))}
          onChange={(value) => onChange({ paymentStatus: value as OrderListQuery['paymentStatus'] })} />
        <FilterSelect id="order-seller" label="Người bán" value={query.sellerId} placeholder="Tất cả người bán"
          items={staffItems(options?.sellers)} onChange={(value) => onChange({ sellerId: value })} />
        {showShipperFilter ? (
          <FilterSelect id="order-shipper" label="Người giao" value={query.shipperId} placeholder="Tất cả người giao"
            items={shipperItems(options?.shippers)} onChange={(value) => onChange({ shipperId: value })} />
        ) : null}
      </div>

      {activeCount > 0 ? (
        <div className="flex items-center justify-between gap-3 text-sm">
          <p className="text-muted-foreground">Đang áp dụng {activeCount} bộ lọc</p>
          <Button type="button" variant="ghost" size="sm" onClick={onClear}>
            <X className="h-4 w-4" aria-hidden="true" />
            Xóa bộ lọc
          </Button>
        </div>
      ) : null}
    </form>
  )
}