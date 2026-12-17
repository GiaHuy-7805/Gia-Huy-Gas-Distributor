import { Search, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Button, Input, Label, Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../../shared/ui'
import type { StaffRef } from '../../orders/types'
import { countActiveInvoiceFilters } from '../services/invoiceQuery'
import type { InvoiceListQuery } from '../types'

const ALL = '__all__'

interface InvoiceFiltersProps {
  query: InvoiceListQuery
  sellers: readonly StaffRef[]
  onChange: (patch: Partial<InvoiceListQuery>) => void
  onClear: () => void
}

export function InvoiceFilters({ query, sellers, onChange, onClear }: InvoiceFiltersProps) {
  // Ô tìm kiếm chỉ cập nhật URL sau khi ngừng gõ 300ms.
  const [searchText, setSearchText] = useState(query.q)
  useEffect(() => setSearchText(query.q), [query.q])
  useEffect(() => {
    if (searchText.trim() === query.q) return
    const timer = setTimeout(() => onChange({ q: searchText.trim() }), 300)
    return () => clearTimeout(timer)
  }, [searchText, query.q, onChange])

  const activeCount = countActiveInvoiceFilters(query)
  return (
    <form role="search" aria-label="Bộ lọc hóa đơn" onSubmit={(event) => event.preventDefault()} className="space-y-3 p-4">
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-[1fr_11rem_11rem_14rem]">
        <div className="space-y-1.5">
          <Label htmlFor="invoice-search">Tìm kiếm</Label>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <Input id="invoice-search" type="search" className="pl-9" value={searchText} onChange={(event) => setSearchText(event.target.value)} placeholder="Số hóa đơn, mã đơn, tên khách hoặc số điện thoại" autoComplete="off" />
          </div>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="invoice-from">Phát hành từ</Label>
          <Input id="invoice-from" type="date" value={query.dateFrom} max={query.dateTo || undefined} onChange={(event) => onChange({ dateFrom: event.target.value })} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="invoice-to">Đến ngày</Label>
          <Input id="invoice-to" type="date" value={query.dateTo} min={query.dateFrom || undefined} onChange={(event) => onChange({ dateTo: event.target.value })} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="invoice-seller">Người bán</Label>
          <Select value={query.sellerId || ALL} onValueChange={(value) => onChange({ sellerId: value === ALL ? '' : value })}>
            <SelectTrigger id="invoice-seller"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>Tất cả người bán</SelectItem>
              {sellers.map((seller) => <SelectItem key={seller.id} value={seller.id}>{seller.employmentEnded ? `${seller.fullName} (đã nghỉ)` : seller.fullName}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      </div>
      {activeCount > 0 ? (
        <div className="flex items-center justify-between gap-3 text-sm">
          <p className="text-muted-foreground">Đang áp dụng {activeCount} bộ lọc</p>
          <Button type="button" variant="ghost" size="sm" onClick={onClear}><X className="h-4 w-4" aria-hidden="true" />Xóa bộ lọc</Button>
        </div>
      ) : null}
    </form>
  )
}
