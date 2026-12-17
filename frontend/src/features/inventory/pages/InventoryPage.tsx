import { Boxes, Flame, PackageOpen, RefreshCw, Search, TriangleAlert, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import { env } from '../../../shared/config/env'
import { CLIENT_ERROR_CODES } from '../../../shared/api/ApiError'
import { useLoadState } from '../../../shared/hooks/useLoadState'
import { Badge, Button, Card, CardContent, Input, Switch, Label, Toast, ToastDescription, ToastProvider, ToastTitle, ToastViewport } from '../../../shared/ui'
import { formatQuantity } from '../../../shared/utils/format'
import { useAuth } from '../../auth/useAuth'
import { AdjustStockDialog } from '../components/AdjustStockDialog'
import { InventoryTable } from '../components/InventoryTable'
import { InventoryTabs } from '../components/InventoryTabs'
import { FilterChip } from '../../../shared/components/FilterChip'
import { canWriteInventory } from '../permissions'
import { inventoryService } from '../services/inventoryService'
import { CATEGORY_LABELS, CATEGORY_ORDER, type InventoryItem } from '../types'
import { EMPTY_INVENTORY_FILTERS, filterInventory, needsRestock, summarizeInventory, type InventoryFilters } from '../utils/inventory'

function Kpi({ icon: Icon, label, value, hint, danger = false }: { icon: typeof Boxes; label: string; value: string; hint: string; danger?: boolean }) {
  return (
    <Card className="flex items-start gap-3 p-4">
      <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${danger ? 'bg-warning-soft text-warning' : 'bg-primary/10 text-primary'}`}>
        <Icon className="h-[1.125rem] w-[1.125rem]" aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <p className="text-xs font-semibold text-muted-foreground">{label}</p>
        <p className="mt-0.5 text-xl font-bold tabular-nums tracking-tight">{value}</p>
        <p className="mt-1 text-xs leading-4 text-muted-foreground">{hint}</p>
      </div>
    </Card>
  )
}

/** UC-08, UC-20: tồn hiện tại (bình đầy / vỏ rỗng tách riêng) và cảnh báo dưới mức tối thiểu (BR-22). Chỉ xem; không sửa trực tiếp số tồn. */
export function InventoryPage() {
  const { user } = useAuth()
  const canWrite = canWriteInventory(user)
  const { state, reload } = useLoadState((signal) => inventoryService.getOverview(signal), { errorMessage: 'Không tải được tồn kho. Vui lòng thử lại.' })
  const [filters, setFilters] = useState<InventoryFilters>(EMPTY_INVENTORY_FILTERS)
  const [adjusting, setAdjusting] = useState<InventoryItem | null>(null)
  const [toast, setToast] = useState<{ id: number; title: string; description: string } | null>(null)

  const items = useMemo(() => (state.status === 'success' ? state.data.items : []), [state])
  const visible = useMemo(() => filterInventory(items, filters), [items, filters])
  const summary = useMemo(() => summarizeInventory(items), [items])
  const restockList = useMemo(() => items.filter(needsRestock), [items])
  const filterActive = filters.search.trim() !== '' || filters.category !== null || filters.restockOnly

  return (
    <ToastProvider swipeDirection="right">
      <div className="space-y-5">
        <header className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Kho</h1>
            <p className="mt-1 text-sm text-muted-foreground">Tồn bình đầy, vỏ rỗng và hàng khác. Tồn thay đổi qua nhập kho, bán hàng, thu hồi vỏ và điều chỉnh, không sửa trực tiếp.</p>
          </div>
          {env.useMock ? <Badge variant="warning">Dữ liệu demo</Badge> : null}
        </header>
        <InventoryTabs canWrite={canWrite} />

        {state.status === 'error' ? (
          <Card role="alert">
            <CardContent className="flex flex-col items-center gap-3 p-8 text-center">
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-destructive/10 text-destructive"><TriangleAlert className="h-6 w-6" aria-hidden="true" /></span>
              <h2 className="text-base font-semibold">Không tải được tồn kho</h2>
              <p className="max-w-lg text-sm text-muted-foreground">{state.message}</p>
              {state.code === CLIENT_ERROR_CODES.notImplemented ? <p className="max-w-lg text-xs text-muted-foreground">Backend chưa có API kho. Đặt VITE_USE_MOCK=true trong .env.local để xem dữ liệu demo.</p> : null}
              <Button type="button" variant="outline" onClick={reload}><RefreshCw className="h-4 w-4" aria-hidden="true" /> Thử lại</Button>
            </CardContent>
          </Card>
        ) : state.status === 'loading' ? (
          <div className="space-y-3" role="status" aria-busy="true" aria-label="Đang tải tồn kho">
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{Array.from({ length: 4 }, (_, i) => <div key={i} className="h-24 animate-pulse rounded-xl bg-muted" />)}</div>
            <div className="h-64 animate-pulse rounded-xl bg-muted" />
          </div>
        ) : (
          <>
            <section aria-label="Tổng quan kho" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <Kpi icon={Boxes} label="Sản phẩm" value={formatQuantity(summary.productCount)} hint="Đang theo dõi tồn" />
              <Kpi icon={Flame} label="Bình gas đầy" value={formatQuantity(summary.gasFullQuantity)} hint="Gas lớn và gas nhỏ" />
              <Kpi icon={PackageOpen} label="Vỏ rỗng" value={formatQuantity(summary.gasEmptyShells)} hint="Vỏ đã thu về kho" />
              <Kpi icon={TriangleAlert} label="Cần nhập hàng" value={formatQuantity(summary.restockCount)} hint="Hết hoặc dưới mức tối thiểu" danger={summary.restockCount > 0} />
            </section>

            {restockList.length > 0 ? (
              <div role="note" className="rounded-lg border bg-warning-soft p-3 text-sm text-warning">
                <p className="font-semibold">Gợi ý nhập hàng</p>
                <ul className="mt-1 list-inside list-disc">
                  {restockList.map((item) => (
                    <li key={item.productId}>
                      {item.name} · {item.brand}: còn {formatQuantity(item.fullQuantity)} {item.hasShell ? 'bình đầy' : item.unit}, mức tối thiểu {formatQuantity(item.minStock)}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative min-w-[14rem] flex-1 sm:max-w-sm">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                  <Input
                    type="search"
                    value={filters.search}
                    onChange={(event) => setFilters({ ...filters, search: event.target.value })}
                    placeholder="Tìm sản phẩm hoặc thương hiệu"
                    aria-label="Tìm sản phẩm hoặc thương hiệu"
                    className="pl-9 [&::-webkit-search-cancel-button]:hidden"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <Switch id="restock-only" checked={filters.restockOnly} onCheckedChange={(checked) => setFilters({ ...filters, restockOnly: checked })} />
                  <Label htmlFor="restock-only" className="cursor-pointer font-medium">Chỉ hàng cần nhập</Label>
                </div>
                {filterActive ? (
                  <Button type="button" variant="ghost" size="sm" onClick={() => setFilters(EMPTY_INVENTORY_FILTERS)}><X className="h-4 w-4" aria-hidden="true" /> Xóa bộ lọc</Button>
                ) : null}
              </div>
              <div role="group" aria-label="Loại hàng" className="flex flex-wrap gap-1.5">
                <FilterChip pressed={filters.category === null} onClick={() => setFilters({ ...filters, category: null })}>Tất cả loại</FilterChip>
                {CATEGORY_ORDER.map((category) => (
                  <FilterChip key={category} pressed={filters.category === category} onClick={() => setFilters({ ...filters, category: filters.category === category ? null : category })}>
                    {CATEGORY_LABELS[category]}
                  </FilterChip>
                ))}
              </div>
            </div>

            {visible.length === 0 ? (
              <Card>
                <CardContent className="flex flex-col items-center gap-3 p-10 text-center">
                  <span className="flex h-12 w-12 items-center justify-center rounded-full bg-secondary text-muted-foreground"><Boxes className="h-6 w-6" aria-hidden="true" /></span>
                  <h2 className="text-base font-semibold">{items.length === 0 ? 'Chưa có sản phẩm nào' : 'Không có sản phẩm khớp bộ lọc'}</h2>
                  <p className="max-w-md text-sm text-muted-foreground">{items.length === 0 ? 'Thêm sản phẩm ở module Sản phẩm để theo dõi tồn kho.' : 'Thử đổi từ khóa hoặc bỏ bớt bộ lọc.'}</p>
                  {items.length > 0 ? <Button type="button" onClick={() => setFilters(EMPTY_INVENTORY_FILTERS)}>Xóa bộ lọc</Button> : null}
                </CardContent>
              </Card>
            ) : (
              <InventoryTable items={visible} canWrite={canWrite} onAdjust={setAdjusting} />
            )}
          </>
        )}
      </div>

      <AdjustStockDialog
        item={adjusting}
        onClose={() => setAdjusting(null)}
        onAdjusted={(summaryText) => {
          setToast({ id: Date.now(), title: 'Đã ghi điều chỉnh kho', description: summaryText })
          reload()
        }}
      />
      {toast ? (
        <Toast key={toast.id} open onOpenChange={(open) => (open ? undefined : setToast(null))} duration={3500}>
          <ToastTitle className="text-sm font-semibold">{toast.title}</ToastTitle>
          <ToastDescription className="mt-1 text-xs text-muted-foreground">{toast.description}</ToastDescription>
        </Toast>
      ) : null}
      <ToastViewport />
    </ToastProvider>
  )
}
