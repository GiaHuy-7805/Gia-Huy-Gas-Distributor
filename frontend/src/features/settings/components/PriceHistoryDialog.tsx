import { useMemo } from 'react'
import { LoadErrorNotice, LoadingBlock } from '../../../shared/components/AsyncState'
import { useLoadState } from '../../../shared/hooks/useLoadState'
import { Badge, Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../../shared/ui'
import { formatDate, formatDateTime, formatVnd, todayIsoDate } from '../../../shared/utils/format'
import { settingsService } from '../services/settingsService'
import type { PriceHistory, ProductPriceRow } from '../types'
import { classifyPriceVersions, type PriceVersionStatus } from '../utils'

const STATUS_BADGE: Record<PriceVersionStatus, { label: string; variant: 'success' | 'info' | 'secondary' }> = {
  CURRENT: { label: 'Đang áp dụng', variant: 'success' },
  SCHEDULED: { label: 'Chờ áp dụng', variant: 'info' },
  SUPERSEDED: { label: 'Đã thay thế', variant: 'secondary' },
}

/** Lịch sử giá của một sản phẩm (BR-25). Chỉ đọc; mount mới cho mỗi lần mở. */
export function PriceHistoryDialog({ row, onClose }: { row: ProductPriceRow; onClose: () => void }) {
  const { state, reload } = useLoadState(() => settingsService.getPriceHistory(row.productId))

  return (
    <Dialog open onOpenChange={(open) => (!open ? onClose() : undefined)}>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle>Lịch sử giá · {row.productName}</DialogTitle>
          <DialogDescription>Mọi mức giá đã đặt, mới nhất ở trên. Giá cũ không bị xóa hay ghi đè.</DialogDescription>
        </DialogHeader>
        <div className="mt-4">
          {state.status === 'loading' ? <LoadingBlock label="Đang tải lịch sử giá…" /> : null}
          {state.status === 'error' ? <LoadErrorNotice error={state.error} onRetry={reload} /> : null}
          {state.status === 'success' ? <HistoryTable history={state.data} /> : null}
        </div>
      </DialogContent>
    </Dialog>
  )
}

function HistoryTable({ history }: { history: PriceHistory }) {
  const versions = useMemo(() => classifyPriceVersions(history.versions, todayIsoDate()), [history.versions])
  return (
    <div className="max-h-[60vh] overflow-auto rounded-md border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Giá</TableHead>
            <TableHead>Áp dụng từ</TableHead>
            <TableHead>Trạng thái</TableHead>
            <TableHead>Người đặt</TableHead>
            <TableHead>Lúc đặt</TableHead>
            <TableHead>Ghi chú</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {versions.map((version) => (
            <TableRow key={version.id}>
              <TableCell className="font-semibold tabular-nums">{formatVnd(version.price)}</TableCell>
              <TableCell>{formatDate(version.effectiveFrom)}</TableCell>
              <TableCell><Badge variant={STATUS_BADGE[version.status].variant}>{STATUS_BADGE[version.status].label}</Badge></TableCell>
              <TableCell>{version.createdBy}</TableCell>
              <TableCell className="whitespace-nowrap">{formatDateTime(version.createdAt)}</TableCell>
              <TableCell className="text-muted-foreground">{version.note ?? '—'}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}
