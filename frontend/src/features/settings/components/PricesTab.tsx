import { History, Search, Tag } from 'lucide-react'
import { useMemo, useState } from 'react'
import { EmptyState, LoadErrorNotice, LoadingBlock } from '../../../shared/components/AsyncState'
import { InlineNotice } from '../../../shared/components/InlineNotice'
import { useLoadState } from '../../../shared/hooks/useLoadState'
import { Badge, Button, Card, Input, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../../shared/ui'
import { formatDate, formatVnd } from '../../../shared/utils/format'
import { settingsService } from '../services/settingsService'
import type { ProductPriceRow } from '../types'
import { PriceHistoryDialog } from './PriceHistoryDialog'
import { SchedulePriceDialog } from './SchedulePriceDialog'

/** Bảng giá mặc định (UC-28, BR-25). Giá thỏa thuận theo khách chỉnh ở trang Khách hàng. */
export function PricesTab() {
  const { state, reload, setData } = useLoadState(() => settingsService.listProductPrices())
  const [query, setQuery] = useState('')
  const [scheduleTarget, setScheduleTarget] = useState<ProductPriceRow | null>(null)
  const [historyTarget, setHistoryTarget] = useState<ProductPriceRow | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const rows = state.status === 'success' ? state.data : null
  const filtered = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase('vi')
    if (!rows) return []
    return needle ? rows.filter((row) => `${row.productName} ${row.brandName} ${row.categoryName}`.toLocaleLowerCase('vi').includes(needle)) : rows
  }, [rows, query])

  if (state.status === 'loading') return <LoadingBlock label="Đang tải bảng giá…" />
  if (state.status === 'error') return <LoadErrorNotice error={state.error} onRetry={reload} />

  return (
    <div className="space-y-4">
      <InlineNotice variant="info">
        Đổi giá bằng cách đặt <strong>giá mới kèm ngày áp dụng</strong>; giá cũ được giữ trong lịch sử (BR-25). Hóa đơn đã phát hành không bị ảnh hưởng.
        Giá thỏa thuận theo từng khách chỉnh ở trang Khách hàng.
      </InlineNotice>
      {notice ? <InlineNotice variant="success" onDismiss={() => setNotice(null)}>{notice}</InlineNotice> : null}

      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3 p-4">
          <div className="relative w-full sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <Input aria-label="Tìm sản phẩm" placeholder="Tìm theo tên, hãng, loại…" className="pl-9" value={query} onChange={(event) => setQuery(event.target.value)} />
          </div>
          {query ? <Button variant="ghost" size="sm" onClick={() => setQuery('')}>Xóa bộ lọc</Button> : null}
        </div>

        {filtered.length === 0 ? (
          <EmptyState title={rows && rows.length > 0 ? 'Không có sản phẩm khớp' : 'Chưa có sản phẩm'}>
            {rows && rows.length > 0 ? 'Thử từ khóa khác hoặc xóa bộ lọc.' : 'Sản phẩm được tạo ở trang Sản phẩm; giá mặc định hiện ở đây.'}
          </EmptyState>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Sản phẩm</TableHead>
                <TableHead className="text-right">Giá hiện tại</TableHead>
                <TableHead>Giá mới (đã đặt)</TableHead>
                <TableHead className="text-right">Thao tác</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((row) => (
                <TableRow key={row.productId}>
                  <TableCell>
                    <p className="font-semibold">{row.productName}</p>
                    <p className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                      {row.categoryName} · {row.brandName}
                      {row.hasContainer ? <Badge variant="secondary">Có vỏ</Badge> : null}
                    </p>
                  </TableCell>
                  <TableCell className="text-right">
                    <p className="font-semibold tabular-nums">{formatVnd(row.currentPrice)}</p>
                    <p className="text-xs text-muted-foreground">từ {formatDate(row.currentEffectiveFrom)}</p>
                  </TableCell>
                  <TableCell>
                    {row.nextPrice ? (
                      <>
                        <p className="font-semibold tabular-nums">{formatVnd(row.nextPrice.price)}</p>
                        <p className="text-xs text-muted-foreground">áp dụng từ {formatDate(row.nextPrice.effectiveFrom)}</p>
                      </>
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    )}
                  </TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-2">
                      <Button size="sm" variant="outline" onClick={() => setHistoryTarget(row)}>
                        <History className="h-4 w-4" aria-hidden="true" />
                        Lịch sử giá
                      </Button>
                      <Button size="sm" onClick={() => setScheduleTarget(row)}>
                        <Tag className="h-4 w-4" aria-hidden="true" />
                        Đặt giá mới
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>

      {scheduleTarget ? (
        <SchedulePriceDialog
          key={scheduleTarget.productId}
          row={scheduleTarget}
          onClose={() => setScheduleTarget(null)}
          onSaved={(updated) => {
            if (rows) setData(rows.map((row) => (row.productId === updated.productId ? updated : row)))
            setNotice(`Đã đặt giá mới cho ${updated.productName}. Giá cũ vẫn nằm trong lịch sử giá.`)
            setScheduleTarget(null)
          }}
        />
      ) : null}
      {historyTarget ? <PriceHistoryDialog key={historyTarget.productId} row={historyTarget} onClose={() => setHistoryTarget(null)} /> : null}
    </div>
  )
}
