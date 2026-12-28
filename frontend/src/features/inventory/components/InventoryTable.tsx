import { ClipboardList, History, PackagePlus, SlidersHorizontal } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Button, Card, cn, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../../shared/ui'
import { ROUTE_PATHS } from '../../../shared/config/paths'
import { formatQuantity } from '../../../shared/utils/format'
import { CATEGORY_LABELS, type InventoryItem } from '../types'
import { groupByCategory, shortfall, stockStatus } from '../utils/inventory'
import { StockStatusBadge } from './StockBadges'

interface InventoryTableProps {
  items: readonly InventoryItem[]
  canWrite: boolean
  onAdjust: (item: InventoryItem) => void
}

function restockHint(item: InventoryItem): string | null {
  const missing = shortfall(item)
  if (missing <= 0 && stockStatus(item) === 'OK') return null
  return missing > 0 ? `Cần nhập thêm ít nhất ${formatQuantity(missing)} ${item.unit}` : null
}

function ItemActions({ item, canWrite, onAdjust }: { item: InventoryItem; canWrite: boolean; onAdjust: (item: InventoryItem) => void }) {
  const history = `${ROUTE_PATHS.inventoryHistory}?product=${encodeURIComponent(item.productId)}`
  return (
    <div className="flex flex-wrap items-center justify-end gap-1.5 md:flex-nowrap">
      {canWrite ? (
        <Button asChild size="sm" variant={stockStatus(item) === 'OK' ? 'outline' : 'default'} className="whitespace-nowrap px-2.5">
          <Link to={`${ROUTE_PATHS.inventoryReceive}?product=${encodeURIComponent(item.productId)}`}>
            <PackagePlus className="h-4 w-4" aria-hidden="true" /> Nhập kho
          </Link>
        </Button>
      ) : null}
      {canWrite ? (
        <Button type="button" size="sm" variant="ghost" className="whitespace-nowrap px-2.5" onClick={() => onAdjust(item)} aria-label={`Điều chỉnh kho ${item.name} ${item.brand}`}>
          <SlidersHorizontal className="h-4 w-4" aria-hidden="true" /> Điều chỉnh
        </Button>
      ) : null}
      <Button asChild size="sm" variant="ghost" className="whitespace-nowrap px-2.5">
        <Link to={history} aria-label={`Xem lịch sử ${item.name} ${item.brand}`}>
          <History className="h-4 w-4" aria-hidden="true" /> Lịch sử
        </Link>
      </Button>
    </div>
  )
}

/** Bình đầy và vỏ rỗng luôn nằm ở hai cột riêng; hàng không có vỏ chỉ có một số lượng. */
function QuantityCells({ item }: { item: InventoryItem }) {
  const status = stockStatus(item)
  return (
    <>
      <TableCell className="whitespace-nowrap text-right tabular-nums">
        <span className={cn('font-semibold', status === 'OUT' && 'text-destructive', status === 'LOW' && 'text-warning')}>{formatQuantity(item.fullQuantity)}</span>{' '}
        <span className="text-muted-foreground">{item.hasShell ? 'bình đầy' : item.unit}</span>
      </TableCell>
      <TableCell className="whitespace-nowrap text-right tabular-nums">
        {item.emptyShells === null ? (
          <span className="text-muted-foreground" title="Sản phẩm không có vỏ thu hồi">—</span>
        ) : (
          <>
            <span className="font-semibold">{formatQuantity(item.emptyShells)}</span> <span className="text-muted-foreground">vỏ rỗng</span>
          </>
        )}
      </TableCell>
    </>
  )
}

/** Tồn theo loại hàng. Desktop: bảng cố định độ rộng cột để các nhóm thẳng hàng tuyệt đối; màn hẹp: card. */
export function InventoryTable({ items, canWrite, onAdjust }: InventoryTableProps) {
  const groups = groupByCategory(items)
  return (
    <>
      <div className="hidden space-y-4 md:block">
        {groups.map((group) => (
          <Card key={group.category} className="overflow-hidden">
            <h2 className="flex items-center gap-2 border-b bg-muted/60 px-4 py-2.5 text-sm font-semibold">
              <ClipboardList className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
              {CATEGORY_LABELS[group.category]}
              <span className="font-normal text-muted-foreground">({group.items.length} sản phẩm)</span>
            </h2>
            <Table className={cn('table-fixed', canWrite ? 'min-w-[1260px]' : 'min-w-[1020px]')}>
              <colgroup>
                <col className="w-[48px]" />
                <col />
                <col className="w-[120px]" />
                <col className="w-[124px]" />
                <col className="w-[100px]" />
                <col className="w-[84px]" />
                <col className="w-[216px]" />
                <col className={canWrite ? 'w-[356px]' : 'w-[116px]'} />
              </colgroup>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="text-center">STT</TableHead>
                  <TableHead>Sản phẩm</TableHead>
                  <TableHead>Thương hiệu</TableHead>
                  <TableHead className="text-right">Bình đầy / Tồn</TableHead>
                  <TableHead className="text-right">Vỏ rỗng</TableHead>
                  <TableHead className="text-right">Tối thiểu</TableHead>
                  <TableHead>Trạng thái</TableHead>
                  <TableHead className="text-right">Thao tác</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {group.items.map((item, index) => {
                  const hint = restockHint(item)
                  return (
                    <TableRow key={item.productId}>
                      <TableCell className="text-center text-xs tabular-nums text-muted-foreground">{index + 1}</TableCell>
                      <TableCell className="font-medium leading-snug">{item.name}</TableCell>
                      <TableCell className="truncate text-muted-foreground" title={item.brand}>{item.brand}</TableCell>
                      <QuantityCells item={item} />
                      <TableCell className="whitespace-nowrap text-right tabular-nums text-muted-foreground">{formatQuantity(item.minStock)}</TableCell>
                      <TableCell>
                        <div className="space-y-1">
                          <StockStatusBadge status={stockStatus(item)} />
                          {hint ? <p className="text-xs leading-snug text-muted-foreground">{hint}</p> : null}
                        </div>
                      </TableCell>
                      <TableCell>
                        <ItemActions item={item} canWrite={canWrite} onAdjust={onAdjust} />
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </Card>
        ))}
      </div>

      <div className="space-y-5 md:hidden">
        {groups.map((group) => (
          <section key={group.category} aria-label={CATEGORY_LABELS[group.category]} className="space-y-2">
            <h2 className="text-sm font-semibold text-muted-foreground">{CATEGORY_LABELS[group.category]}</h2>
            {group.items.map((item) => {
              const hint = restockHint(item)
              return (
                <Card key={item.productId} className="space-y-3 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold">{item.name}</p>
                      <p className="text-xs text-muted-foreground">{item.brand}</p>
                    </div>
                    <StockStatusBadge status={stockStatus(item)} />
                  </div>
                  <dl className="grid grid-cols-3 gap-2 text-sm">
                    <div>
                      <dt className="text-xs text-muted-foreground">{item.hasShell ? 'Bình đầy' : `Tồn (${item.unit})`}</dt>
                      <dd className="font-semibold tabular-nums">{formatQuantity(item.fullQuantity)}</dd>
                    </div>
                    <div>
                      <dt className="text-xs text-muted-foreground">Vỏ rỗng</dt>
                      <dd className="font-semibold tabular-nums">{item.emptyShells === null ? '—' : formatQuantity(item.emptyShells)}</dd>
                    </div>
                    <div>
                      <dt className="text-xs text-muted-foreground">Tối thiểu</dt>
                      <dd className="tabular-nums">{formatQuantity(item.minStock)}</dd>
                    </div>
                  </dl>
                  {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
                  <ItemActions item={item} canWrite={canWrite} onAdjust={onAdjust} />
                </Card>
              )
            })}
          </section>
        ))}
      </div>
    </>
  )
}
