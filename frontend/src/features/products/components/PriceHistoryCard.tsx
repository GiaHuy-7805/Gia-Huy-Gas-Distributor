import { History, Tag } from 'lucide-react'
import { useState } from 'react'
import { Alert, Badge, Button, Card, CardContent, CardDescription, CardHeader, CardTitle, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../../shared/ui'
import { formatDateKey, formatVnd, getVietnamDateKey } from '../../../shared/utils/format'
import { describePriceHistory } from '../lib/priceHistory'
import type { ProductDetail, PriceEntryState } from '../types'
import { SetPriceDialog } from './SetPriceDialog'

const STATE_BADGE: Record<PriceEntryState, { label: string; variant: 'success' | 'info' | 'secondary' }> = {
  CURRENT: { label: 'Đang áp dụng', variant: 'success' },
  SCHEDULED: { label: 'Đã lên lịch', variant: 'info' },
  EXPIRED: { label: 'Hết hiệu lực', variant: 'secondary' },
}

interface PriceHistoryCardProps {
  product: ProductDetail
  canEditPrice: boolean
  onSaved: (product: ProductDetail) => void
}

export function PriceHistoryCard({ product, canEditPrice, onSaved }: PriceHistoryCardProps) {
  const [open, setOpen] = useState(false)
  const rows = describePriceHistory(product.priceHistory, getVietnamDateKey())

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <CardTitle className="flex items-center gap-2"><Tag className="h-4 w-4" aria-hidden="true" /> Giá mặc định</CardTitle>
            <CardDescription>Đổi giá bằng cách đặt mức mới kèm ngày áp dụng (BR-25).</CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div>
          {product.currentPrice === null ? (
            <Alert variant="warning" title="Chưa có giá">{canEditPrice ? 'Đặt giá để sản phẩm có thể bán.' : 'Chờ ADMIN đặt giá mặc định.'}</Alert>
          ) : (
            <>
              <p className="text-xs text-muted-foreground">Giá hiện tại</p>
              <p className="text-3xl font-extrabold tabular-nums">{formatVnd(product.currentPrice)}<span className="ml-1 text-sm font-medium text-muted-foreground">/ {product.unit}</span></p>
              {product.nextPrice ? <p className="mt-1 text-sm text-info">Từ {formatDateKey(product.nextPrice.validFrom)}: {formatVnd(product.nextPrice.price)}</p> : null}
            </>
          )}
        </div>

        {canEditPrice ? (
          <Button type="button" onClick={() => setOpen(true)}><Tag className="h-4 w-4" aria-hidden="true" /> Đặt giá mới</Button>
        ) : (
          <p className="text-xs text-muted-foreground">Chỉ ADMIN được đặt giá. Bạn có thể xem lịch sử giá.</p>
        )}

        <div>
          <h4 className="mb-2 flex items-center gap-2 text-sm font-bold"><History className="h-4 w-4" aria-hidden="true" /> Lịch sử giá</h4>
          {rows.length === 0 ? (
            <p className="rounded-lg border border-dashed p-4 text-center text-sm text-muted-foreground">Chưa có mức giá nào.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="h-9 px-2">Từ ngày</TableHead>
                  <TableHead className="h-9 px-2 text-right">Giá</TableHead>
                  <TableHead className="h-9 px-2">Trạng thái</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell className="whitespace-nowrap px-2 py-2">
                      {formatDateKey(row.validFrom)}
                      <span className="block text-xs text-muted-foreground">{row.createdBy}{row.note ? ` · ${row.note}` : ''}</span>
                    </TableCell>
                    <TableCell className="whitespace-nowrap px-2 py-2 text-right font-semibold tabular-nums">{formatVnd(row.price)}</TableCell>
                    <TableCell className="px-2 py-2"><Badge variant={STATE_BADGE[row.state].variant}>{STATE_BADGE[row.state].label}</Badge></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </div>
      </CardContent>
      {canEditPrice ? <SetPriceDialog open={open} product={product} onOpenChange={setOpen} onSaved={(updated) => { setOpen(false); onSaved(updated) }} /> : null}
    </Card>
  )
}
