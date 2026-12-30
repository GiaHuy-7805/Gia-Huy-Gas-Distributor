import {
  Cog,
  Flame,
  Layers,
  Link2,
  PackagePlus,
  Search,
  ShoppingCart,
  Trash2,
  TriangleAlert,
  Wrench,
} from 'lucide-react'
import { useCallback, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { getErrorMessage } from '../../../shared/api/errors'
import { FilterChip } from '../../../shared/components/FilterChip'
import { PageHeader } from '../../../shared/components/PageHeader'
import { Pagination } from '../../../shared/components/Pagination'
import { EmptyState, ErrorState, LoadingBlock } from '../../../shared/components/StateBlocks'
import { productDetailPath, ROUTE_PATHS } from '../../../shared/config/paths'
import { useAsyncResource } from '../../../shared/hooks/useAsyncResource'
import {
  Alert,
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '../../../shared/ui'
import { formatQuantity, formatVnd } from '../../../shared/utils/format'
import { hasPermission } from '../../auth/permissions'
import { useAuth } from '../../auth/useAuth'
import { resolveProductImage } from '../../products/lib/productImages'
import { stoveService } from '../services/stoveService'
import { PART_ROLE_LABELS, type PartRole, type SparePartItem, type StoveItem } from '../types'

type ScopeFilter = 'ALL' | 'UNIVERSAL' | 'DEDICATED'

const PART_ROLES = Object.keys(PART_ROLE_LABELS) as PartRole[]

function quickSellUrl(productId: string) {
  return `${ROUTE_PATHS.orders}?create=1&productId=${encodeURIComponent(productId)}`
}

export function StovesPage() {
  const { user } = useAuth()
  const canEdit = Boolean(user && hasPermission(user, 'PRODUCT_WRITE'))
  const [params, setParams] = useSearchParams()
  const activeTab = params.get('tab') === 'parts' ? 'parts' : 'stoves'

  const load = useCallback(() => stoveService.getCatalog(), [])
  const { status, data, error, reload } = useAsyncResource(load)

  const [stoveQuery, setStoveQuery] = useState('')
  const [brandFilter, setBrandFilter] = useState('ALL')
  const [stovePage, setStovePage] = useState(1)
  const [partQuery, setPartQuery] = useState('')
  const [scopeFilter, setScopeFilter] = useState<ScopeFilter>('ALL')
  const [roleFilter, setRoleFilter] = useState<'ALL' | PartRole>('ALL')

  const [selectedStoveId, setSelectedStoveId] = useState<string | null>(null)
  const [linkPartId, setLinkPartId] = useState('')
  const [linkRole, setLinkRole] = useState<PartRole>('MAM_CHIA_LUA')
  const [linkNote, setLinkNote] = useState('')
  const [mutating, setMutating] = useState(false)
  const [mutationError, setMutationError] = useState<string | null>(null)

  const setTab = (next: string) =>
    setParams(
      (prev) => {
        const copy = new URLSearchParams(prev)
        if (next === 'stoves') copy.delete('tab')
        else copy.set('tab', next)
        return copy
      },
      { replace: true },
    )

  const brands = useMemo(() => {
    if (!data) return []
    return [...new Set(data.stoves.map((s) => s.brandName))].sort((a, b) => a.localeCompare(b, 'vi'))
  }, [data])

  const universalParts = useMemo<SparePartItem[]>(
    () => (data ? data.parts.filter((p) => p.isUniversal) : []),
    [data],
  )

  const filteredStoves = useMemo<StoveItem[]>(() => {
    if (!data) return []
    const q = stoveQuery.trim().toLowerCase()
    return data.stoves.filter((s) => {
      if (brandFilter !== 'ALL' && s.brandName !== brandFilter) return false
      if (!q) return true
      return (
        s.name.toLowerCase().includes(q) ||
        s.code.toLowerCase().includes(q) ||
        s.brandName.toLowerCase().includes(q) ||
        s.description.toLowerCase().includes(q)
      )
    })
  }, [data, stoveQuery, brandFilter])

  const filteredParts = useMemo<SparePartItem[]>(() => {
    if (!data) return []
    const q = partQuery.trim().toLowerCase()
    return data.parts.filter((p) => {
      if (scopeFilter === 'UNIVERSAL' && !p.isUniversal) return false
      if (scopeFilter === 'DEDICATED' && p.isUniversal) return false
      if (roleFilter !== 'ALL' && p.partRole !== roleFilter) return false
      if (!q) return true
      return (
        p.name.toLowerCase().includes(q) ||
        p.code.toLowerCase().includes(q) ||
        p.brandName.toLowerCase().includes(q) ||
        p.compatibleStoveNames.some((n) => n.toLowerCase().includes(q))
      )
    })
  }, [data, partQuery, scopeFilter, roleFilter])

  const selectedStove = useMemo(
    () => (data && selectedStoveId ? data.stoves.find((s) => s.id === selectedStoveId) ?? null : null),
    [data, selectedStoveId],
  )

  const linkableParts = useMemo(() => {
    if (!data || !selectedStove) return []
    const existing = new Set(selectedStove.dedicatedParts.map((d) => d.id))
    return data.parts.filter((p) => !existing.has(p.id))
  }, [data, selectedStove])

  const handleLinkPart = async () => {
    if (!selectedStove || !linkPartId || mutating) return
    setMutating(true)
    setMutationError(null)
    try {
      await stoveService.linkCompatibility({
        stoveProductId: selectedStove.id,
        partProductId: linkPartId,
        isUniversal: false,
        partRole: linkRole,
        note: linkNote.trim() || undefined,
      })
      setLinkPartId('')
      setLinkNote('')
      reload()
    } catch (caught) {
      setMutationError(getErrorMessage(caught, 'Không gắn được linh kiện vào mẫu bếp này.'))
    } finally {
      setMutating(false)
    }
  }

  const handleUnlinkPart = async (stoveId: string, partId: string) => {
    if (mutating) return
    setMutating(true)
    setMutationError(null)
    try {
      await stoveService.unlinkCompatibility({ stoveProductId: stoveId, partProductId: partId, universal: false })
      reload()
    } catch (caught) {
      setMutationError(getErrorMessage(caught, 'Không gỡ được liên kết linh kiện.'))
    } finally {
      setMutating(false)
    }
  }

  const totalStoveStock = data ? data.stoves.reduce((sum, s) => sum + s.stockFull, 0) : 0
  const lowStockParts = data ? data.parts.filter((p) => p.stockFull < p.effectiveMinStock).length : 0
  const dedicatedPartsCount = data ? data.parts.filter((p) => !p.isUniversal).length : 0

  return (
    <div className="space-y-5">
      <PageHeader
        title="Bếp & Linh kiện"
        description="Quản lý danh mục bếp bán lẻ cùng linh kiện thay thế riêng theo từng mẫu bếp và linh kiện dùng chung (miếng đồng, điếu, kiềng, nút vặn, van dây...)."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {canEdit ? (
              <Button variant="outline" asChild>
                <Link to={ROUTE_PATHS.productNew}>
                  <PackagePlus className="h-4 w-4" aria-hidden="true" /> Thêm bếp / linh kiện
                </Link>
              </Button>
            ) : null}
            <Button asChild>
              <Link to={`${ROUTE_PATHS.orders}?create=1`}>
                <ShoppingCart className="h-4 w-4" aria-hidden="true" /> Tạo đơn bán lẻ
              </Link>
            </Button>
          </div>
        }
      />

      {!data ? (
        status === 'error' ? (
          <Card><ErrorState error={error} onRetry={reload} /></Card>
        ) : (
          <Card><LoadingBlock label="Đang tải danh mục bếp và linh kiện…" /></Card>
        )
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Card>
              <CardContent className="flex items-start justify-between p-4">
                <div>
                  <p className="text-xs font-medium text-muted-foreground">Mẫu bếp kinh doanh</p>
                  <p className="mt-1 text-2xl font-extrabold tabular-nums">{formatQuantity(data.stoves.length)}</p>
                  <p className="mt-1 text-xs text-muted-foreground">{brands.length} thương hiệu ({brands.slice(0, 3).join(', ')}{brands.length > 3 ? '…' : ''})</p>
                </div>
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <Flame className="h-5 w-5" aria-hidden="true" />
                </span>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="flex items-start justify-between p-4">
                <div>
                  <p className="text-xs font-medium text-muted-foreground">Linh kiện bán lẻ</p>
                  <p className="mt-1 text-2xl font-extrabold tabular-nums">{formatQuantity(data.parts.length)}</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {dedicatedPartsCount} riêng theo bếp · {universalParts.length} dùng chung
                  </p>
                </div>
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <Wrench className="h-5 w-5" aria-hidden="true" />
                </span>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="flex items-start justify-between p-4">
                <div>
                  <p className="text-xs font-medium text-muted-foreground">Tổng tồn kho bếp</p>
                  <p className="mt-1 text-2xl font-extrabold tabular-nums">{formatQuantity(totalStoveStock)} cái</p>
                  <p className="mt-1 text-xs text-muted-foreground">Sẵn sàng xuất bán ngay trong Đơn hàng</p>
                </div>
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-success/10 text-success">
                  <Layers className="h-5 w-5" aria-hidden="true" />
                </span>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="flex items-start justify-between p-4">
                <div>
                  <p className="text-xs font-medium text-muted-foreground">Linh kiện dưới tồn tối thiểu</p>
                  <p className={`mt-1 text-2xl font-extrabold tabular-nums ${lowStockParts > 0 ? 'text-destructive' : ''}`}>
                    {formatQuantity(lowStockParts)}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {lowStockParts > 0 ? 'Cần nhập bổ sung tại mục Kho' : 'Tồn kho linh kiện ổn định'}
                  </p>
                </div>
                <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${lowStockParts > 0 ? 'bg-destructive/10 text-destructive' : 'bg-muted text-muted-foreground'}`}>
                  <TriangleAlert className="h-5 w-5" aria-hidden="true" />
                </span>
              </CardContent>
            </Card>
          </div>

          <Tabs value={activeTab} onValueChange={setTab}>
            <TabsList aria-label="Danh mục bếp và linh kiện">
              <TabsTrigger value="stoves">Bếp ({data.stoves.length})</TabsTrigger>
              <TabsTrigger value="parts">Linh kiện bán lẻ ({data.parts.length})</TabsTrigger>
            </TabsList>

            <TabsContent value="stoves" className="space-y-4">
              <div className="flex flex-col gap-2.5 rounded-xl border bg-card p-3 shadow-xs sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">
                <div className="relative min-w-0 flex-1">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                  <Input
                    value={stoveQuery}
                    onChange={(e) => {
                      setStoveQuery(e.target.value)
                      setStovePage(1)
                    }}
                    placeholder="Tìm tên bếp, mã bếp hoặc hãng (Rinnai, Namilux, mặt kính...)"
                    className="pl-9"
                  />
                </div>
                <div className="w-full sm:w-52">
                  <Select
                    value={brandFilter}
                    onValueChange={(v) => {
                      setBrandFilter(v)
                      setStovePage(1)
                    }}
                  >
                    <SelectTrigger aria-label="Lọc theo hãng bếp">
                      <SelectValue placeholder="Tất cả hãng" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="ALL">Tất cả hãng ({data.stoves.length})</SelectItem>
                      {brands.map((brand) => (
                        <SelectItem key={brand} value={brand}>{brand}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {filteredStoves.length === 0 ? (
                <Card>
                  <EmptyState
                    icon={Flame}
                    title="Chưa có mẫu bếp phù hợp"
                    description="Thử đổi từ khóa tìm kiếm hoặc thêm mẫu bếp mới với loại hàng 'Bếp'."
                  />
                </Card>
              ) : (
                <>
                <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                  {filteredStoves.slice((stovePage - 1) * 9, stovePage * 9).map((stove) => {
                    const lowStock = stove.stockFull < stove.effectiveMinStock
                    const img = resolveProductImage({ imageUrl: stove.imageUrl, code: stove.code, name: stove.name, categoryName: 'Bếp' })
                    return (
                      <Card key={stove.id} className="group flex flex-col justify-between overflow-hidden transition-all hover:shadow-md">
                        <div>
                          <Link
                            to={productDetailPath(stove.id)}
                            className="relative block aspect-[4/3] w-full overflow-hidden border-b border-border/75 bg-gradient-to-b from-slate-100/85 to-slate-200/55 dark:from-slate-800/75 dark:to-slate-900/90"
                          >
                            {img ? (
                              <img
                                src={img}
                                alt={stove.name}
                                loading="lazy"
                                className="h-full w-full object-contain p-3 drop-shadow-[0_8px_16px_rgba(15,23,42,0.16)] transition-transform duration-300 group-hover:scale-[1.03] dark:drop-shadow-[0_10px_20px_rgba(0,0,0,0.55)]"
                              />
                            ) : (
                              <div className="flex h-full items-center justify-center bg-muted/30 text-muted-foreground">
                                <Flame className="h-10 w-10 opacity-40" aria-hidden="true" />
                              </div>
                            )}
                            <div className="absolute left-3 top-3 flex items-center gap-1.5">
                              <Badge variant="info" className="shadow-xs">{stove.brandName}</Badge>
                            </div>
                            <div className="absolute right-3 top-3">
                              <Badge variant={lowStock ? 'destructive' : 'success'} className="shadow-xs">
                                Tồn: {formatQuantity(stove.stockFull)} {stove.unit}
                              </Badge>
                            </div>
                          </Link>
                          <CardHeader className="pb-3 pt-3.5">
                            <span className="font-mono text-[11px] font-semibold text-primary/80">{stove.code}</span>
                            <CardTitle className="mt-0.5 text-base leading-snug">
                              <Link to={productDetailPath(stove.id)} className="hover:text-primary hover:underline">
                                {stove.name}
                              </Link>
                            </CardTitle>
                            {stove.description ? (
                              <CardDescription className="line-clamp-2 text-xs">{stove.description}</CardDescription>
                            ) : null}
                          </CardHeader>
                        </div>

                        <CardContent className="space-y-3 pt-0">
                          <div className="flex items-baseline justify-between rounded-lg bg-muted/40 px-3 py-2">
                            <span className="text-xs font-medium text-muted-foreground">Giá bán lẻ</span>
                            <span className="text-lg font-extrabold tabular-nums text-primary">
                              {stove.currentPrice !== null ? formatVnd(stove.currentPrice) : 'Chưa đặt giá'}
                            </span>
                          </div>

                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between text-xs text-muted-foreground">
                              <span className="inline-flex items-center gap-1 font-medium text-foreground">
                                <Cog className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                                Linh kiện tương thích
                              </span>
                              <span>
                                <strong>{stove.dedicatedParts.length}</strong> riêng · <strong>{stove.universalPartCount}</strong> dùng chung
                              </span>
                            </div>
                            {stove.dedicatedParts.length > 0 ? (
                              <div className="flex flex-wrap gap-1">
                                {stove.dedicatedParts.slice(0, 3).map((part) => (
                                  <span
                                    key={part.id}
                                    className="inline-flex items-center rounded-md border bg-background px-2 py-0.5 text-[11px] font-medium text-foreground/90"
                                  >
                                    {PART_ROLE_LABELS[part.partRole]?.split(' / ')[0] ?? part.name}
                                  </span>
                                ))}
                              </div>
                            ) : (
                              <p className="text-[11px] text-muted-foreground">Dùng bộ linh kiện phổ thông ({stove.universalPartCount} món)</p>
                            )}
                          </div>

                          <div className="flex items-center gap-2 pt-1">
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              className="flex-1"
                              onClick={() => {
                                setMutationError(null)
                                setSelectedStoveId(stove.id)
                              }}
                            >
                              <Wrench className="h-3.5 w-3.5" aria-hidden="true" /> Xem linh kiện
                            </Button>
                            <Button size="sm" className="flex-1" asChild>
                              <Link to={quickSellUrl(stove.id)}>
                                <ShoppingCart className="h-3.5 w-3.5" aria-hidden="true" /> Bán ngay
                              </Link>
                            </Button>
                          </div>
                        </CardContent>
                      </Card>
                    )
                  })}
                </div>
                {filteredStoves.length > 9 ? (
                  <Card className="overflow-hidden">
                    <Pagination
                      page={stovePage}
                      pageSize={9}
                      total={filteredStoves.length}
                      unit="mẫu bếp"
                      pageSizeOptions={[9]}
                      onPage={setStovePage}
                      onPageSize={() => {}}
                    />
                  </Card>
                ) : null}
                </>
              )}
            </TabsContent>

            <TabsContent value="parts" className="space-y-4">
              <div className="flex flex-col gap-2.5 rounded-xl border bg-card p-3 shadow-xs sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">
                <div className="relative min-w-0 flex-1">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                  <Input
                    value={partQuery}
                    onChange={(e) => setPartQuery(e.target.value)}
                    placeholder="Tìm miếng đồng, điếu, kiềng, nút vặn, van, dây hoặc tên bếp…"
                    className="pl-9"
                  />
                </div>
                <div className="w-full sm:w-56">
                  <Select value={roleFilter} onValueChange={(v) => setRoleFilter(v as 'ALL' | PartRole)}>
                    <SelectTrigger aria-label="Lọc theo nhóm linh kiện">
                      <SelectValue placeholder="Mọi nhóm linh kiện" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="ALL">Mọi nhóm linh kiện</SelectItem>
                      {PART_ROLES.filter((r) => r !== 'KHAC').map((role) => (
                        <SelectItem key={role} value={role}>{PART_ROLE_LABELS[role]}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <FilterChip pressed={scopeFilter === 'ALL'} onClick={() => setScopeFilter('ALL')}>
                    Tất cả
                  </FilterChip>
                  <FilterChip pressed={scopeFilter === 'UNIVERSAL'} onClick={() => setScopeFilter('UNIVERSAL')}>
                    Dùng chung
                  </FilterChip>
                  <FilterChip pressed={scopeFilter === 'DEDICATED'} onClick={() => setScopeFilter('DEDICATED')}>
                    Riêng theo bếp
                  </FilterChip>
                </div>
              </div>

              <Card className="overflow-hidden">
                <CardContent className="p-0">
                  {filteredParts.length === 0 ? (
                    <EmptyState
                      icon={Wrench}
                      title="Không có linh kiện khớp bộ lọc"
                      description="Thử chọn lại nhóm linh kiện hoặc phạm vi dùng chung / riêng theo bếp."
                    />
                  ) : (
                    <Table>
                      <TableHeader>
                        <TableRow className="hover:bg-transparent">
                          <TableHead className="w-12 text-center">STT</TableHead>
                          <TableHead>Linh kiện bán lẻ</TableHead>
                          <TableHead>Nhóm</TableHead>
                          <TableHead>Tương thích bếp</TableHead>
                          <TableHead className="text-right">Giá bán lẻ</TableHead>
                          <TableHead className="text-right">Tồn kho</TableHead>
                          <TableHead className="w-28 text-right">Bán hàng</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {filteredParts.map((part, idx) => {
                          const lowStock = part.stockFull < part.effectiveMinStock
                          const img = resolveProductImage({ imageUrl: part.imageUrl, code: part.code, name: part.name, categoryName: 'Linh kiện bếp' })
                          return (
                            <TableRow key={part.id}>
                              <TableCell className="text-center text-xs tabular-nums text-muted-foreground">{idx + 1}</TableCell>
                              <TableCell>
                                <div className="flex items-center gap-3">
                                  {img ? (
                                    <img
                                      src={img}
                                      alt={part.name}
                                      loading="lazy"
                                      className="h-11 w-14 shrink-0 rounded-lg border border-border/70 bg-slate-100/80 object-contain p-1 shadow-xs dark:bg-slate-800/75"
                                    />
                                  ) : null}
                                  <div className="min-w-0">
                                    <Link to={productDetailPath(part.id)} className="font-semibold text-foreground hover:text-primary hover:underline">
                                      {part.name}
                                    </Link>
                                    <p className="text-xs text-muted-foreground">
                                      <span className="font-mono">{part.code}</span> · {part.brandName} · ĐVT: {part.unit}
                                    </p>
                                  </div>
                                </div>
                              </TableCell>
                              <TableCell className="whitespace-nowrap">
                                <Badge variant="secondary">{PART_ROLE_LABELS[part.partRole] ?? 'Khác'}</Badge>
                              </TableCell>
                              <TableCell>
                                {part.isUniversal ? (
                                  <Badge variant="success">Dùng chung mọi bếp</Badge>
                                ) : part.compatibleStoveNames.length > 0 ? (
                                  <div className="space-y-0.5">
                                    <Badge variant="info">Riêng theo bếp</Badge>
                                    <p className="text-xs text-muted-foreground">{part.compatibleStoveNames.join(' · ')}</p>
                                  </div>
                                ) : (
                                  <span className="text-xs text-muted-foreground">Chưa gắn mẫu bếp</span>
                                )}
                              </TableCell>
                              <TableCell className="whitespace-nowrap text-right font-bold tabular-nums text-primary">
                                {part.currentPrice !== null ? formatVnd(part.currentPrice) : '—'}
                              </TableCell>
                              <TableCell className="whitespace-nowrap text-right tabular-nums">
                                <Badge variant={lowStock ? 'destructive' : 'secondary'}>
                                  {formatQuantity(part.stockFull)} {part.unit}
                                </Badge>
                              </TableCell>
                              <TableCell className="text-right">
                                <Button size="sm" variant="outline" asChild>
                                  <Link to={quickSellUrl(part.id)}>
                                    <ShoppingCart className="h-3.5 w-3.5" aria-hidden="true" /> Bán
                                  </Link>
                                </Button>
                              </TableCell>
                            </TableRow>
                          )
                        })}
                      </TableBody>
                    </Table>
                  )}
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </>
      )}

      <Dialog open={selectedStove !== null} onOpenChange={(open) => { if (!open) setSelectedStoveId(null) }}>
        <DialogContent className="max-h-[85vh] max-w-2xl overflow-y-auto">
          {selectedStove ? (
            <>
              <DialogHeader>
                <div className="flex items-start gap-4">
                  {(() => {
                    const img = resolveProductImage({ imageUrl: selectedStove.imageUrl, code: selectedStove.code, name: selectedStove.name, categoryName: 'Bếp' })
                    return img ? (
                      <img
                        src={img}
                        alt={selectedStove.name}
                        className="h-20 w-28 shrink-0 rounded-xl border border-border/80 bg-gradient-to-b from-slate-100/90 to-slate-200/60 object-contain p-1.5 shadow-xs dark:from-slate-800/80 dark:to-slate-900/90"
                      />
                    ) : null
                  })()}
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="info">{selectedStove.brandName}</Badge>
                      <span className="font-mono text-xs text-muted-foreground">{selectedStove.code}</span>
                    </div>
                    <DialogTitle>{selectedStove.name}</DialogTitle>
                    <DialogDescription>
                      Giá bán bếp: <strong className="text-primary">{selectedStove.currentPrice !== null ? formatVnd(selectedStove.currentPrice) : 'Chưa đặt giá'}</strong> · Tồn kho: <strong>{formatQuantity(selectedStove.stockFull)} {selectedStove.unit}</strong>. Mọi linh kiện bên dưới đều bán lẻ trực tiếp cho khách.
                    </DialogDescription>
                  </div>
                </div>
              </DialogHeader>

              {mutationError ? <Alert variant="destructive">{mutationError}</Alert> : null}

              <div className="space-y-5">
                <section className="space-y-2.5">
                  <h3 className="flex items-center gap-2 text-sm font-bold text-foreground">
                    <Link2 className="h-4 w-4 text-primary" aria-hidden="true" />
                    Linh kiện riêng cho mẫu bếp này ({selectedStove.dedicatedParts.length})
                  </h3>
                  {selectedStove.dedicatedParts.length === 0 ? (
                    <p className="rounded-lg border border-dashed p-3 text-xs text-muted-foreground">
                      Chưa gắn linh kiện riêng cho mẫu bếp này.
                    </p>
                  ) : (
                    <div className="divide-y rounded-lg border">
                      {selectedStove.dedicatedParts.map((part) => (
                        <div key={part.id} className="flex flex-wrap items-center justify-between gap-2 p-3">
                          <div className="min-w-0 flex-1">
                            <Link to={productDetailPath(part.id)} className="text-sm font-semibold hover:text-primary hover:underline">
                              {part.name}
                            </Link>
                            <p className="text-xs text-muted-foreground">
                              {PART_ROLE_LABELS[part.partRole]} · Tồn: {formatQuantity(part.stockFull)} {part.unit}
                              {part.note ? ` · ${part.note}` : ''}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-bold tabular-nums text-primary">
                              {part.currentPrice !== null ? formatVnd(part.currentPrice) : '—'}
                            </span>
                            <Button size="sm" variant="outline" asChild>
                              <Link to={quickSellUrl(part.id)}>Bán lẻ</Link>
                            </Button>
                            {canEdit ? (
                              <Button
                                type="button"
                                size="icon"
                                variant="ghost"
                                disabled={mutating}
                                aria-label={`Gỡ ${part.name}`}
                                onClick={() => void handleUnlinkPart(selectedStove.id, part.id)}
                                className="h-8 w-8 text-muted-foreground hover:text-destructive"
                              >
                                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              </Button>
                            ) : null}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {canEdit && linkableParts.length > 0 ? (
                    <div className="space-y-2.5 rounded-lg border bg-muted/30 p-3">
                      <p className="text-xs font-semibold text-foreground">Gắn thêm linh kiện riêng vào bếp này</p>
                      <div className="grid gap-2 sm:grid-cols-2">
                        <div className="space-y-1">
                          <Label htmlFor="link-part-select" className="text-xs">Chọn linh kiện</Label>
                          <Select value={linkPartId} onValueChange={setLinkPartId}>
                            <SelectTrigger id="link-part-select"><SelectValue placeholder="Chọn linh kiện…" /></SelectTrigger>
                            <SelectContent>
                              {linkableParts.map((p) => (
                                <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="space-y-1">
                          <Label htmlFor="link-role-select" className="text-xs">Nhóm linh kiện</Label>
                          <Select value={linkRole} onValueChange={(v) => setLinkRole(v as PartRole)}>
                            <SelectTrigger id="link-role-select"><SelectValue /></SelectTrigger>
                            <SelectContent>
                              {PART_ROLES.map((role) => (
                                <SelectItem key={role} value={role}>{PART_ROLE_LABELS[role]}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Input
                          value={linkNote}
                          onChange={(e) => setLinkNote(e.target.value)}
                          placeholder="Ghi chú lắp đặt (tuỳ chọn, VD: họng đốt trái/phải)"
                          className="h-8 flex-1 text-xs"
                        />
                        <Button type="button" size="sm" disabled={!linkPartId || mutating} onClick={() => void handleLinkPart()}>
                          + Gắn linh kiện
                        </Button>
                      </div>
                    </div>
                  ) : null}
                </section>

                <section className="space-y-2.5">
                  <h3 className="flex items-center gap-2 text-sm font-bold text-foreground">
                    <Wrench className="h-4 w-4 text-success" aria-hidden="true" />
                    Linh kiện dùng chung tương thích ({universalParts.length})
                  </h3>
                  <div className="divide-y rounded-lg border">
                    {universalParts.map((part) => (
                      <div key={part.id} className="flex flex-wrap items-center justify-between gap-2 p-3">
                        <div className="min-w-0 flex-1">
                          <Link to={productDetailPath(part.id)} className="text-sm font-semibold hover:text-primary hover:underline">
                            {part.name}
                          </Link>
                          <p className="text-xs text-muted-foreground">
                            {PART_ROLE_LABELS[part.partRole]} · Tồn: {formatQuantity(part.stockFull)} {part.unit}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-bold tabular-nums text-primary">
                            {part.currentPrice !== null ? formatVnd(part.currentPrice) : '—'}
                          </span>
                          <Button size="sm" variant="outline" asChild>
                            <Link to={quickSellUrl(part.id)}>Bán lẻ</Link>
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              </div>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  )
}
