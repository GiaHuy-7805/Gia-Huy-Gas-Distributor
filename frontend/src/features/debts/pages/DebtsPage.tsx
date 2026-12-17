import { Banknote, CalendarClock, HandCoins, Search, SearchX, TriangleAlert, X } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { DemoDataNotice } from '../../../shared/components/DemoDataNotice'
import { KpiCard } from '../../../shared/components/KpiCard'
import { PageHeader } from '../../../shared/components/PageHeader'
import { Pagination } from '../../../shared/components/Pagination'
import { EmptyState, ErrorState, LoadingBlock } from '../../../shared/components/StateBlocks'
import { ForbiddenPage } from '../../../shared/components/StatusPages'
import { useAsyncResource } from '../../../shared/hooks/useAsyncResource'
import { Button, Card, Input, Label, Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../../shared/ui'
import { isIsoDate, todayIsoDate } from '../../../shared/utils/date'
import { formatDate, formatVnd } from '../../../shared/utils/format'
import { useActor } from '../../auth/useActor'
import { ReceivableDetailPanel } from '../components/ReceivableDetailPanel'
import { ReceivableTable } from '../components/ReceivableTable'
import { RecordPaymentDialog } from '../components/RecordPaymentDialog'
import { ReminderPanel } from '../components/ReminderPanel'
import { getDebtCapabilities } from '../permissions'
import { debtService } from '../services/debtService'
import type { DebtReminders, DebtScope, ReceivableQuery, ReceivableStatusFilter, ReceivableSummary } from '../types'

const PAGE_SIZE = 10
const STATUS_FILTERS: readonly ReceivableStatusFilter[] = ['ALL', 'ATTENTION', 'CHUA_DEN_HAN', 'DEN_HAN', 'QUA_HAN', 'DA_THANH_TOAN']
const STATUS_LABELS: Record<ReceivableStatusFilter, string> = {
  ALL: 'Tất cả',
  ATTENTION: 'Cần thu ngay (đến hạn + quá hạn)',
  CHUA_DEN_HAN: 'Chưa đến hạn',
  DEN_HAN: 'Đến hạn hôm nay',
  QUA_HAN: 'Quá hạn',
  DA_THANH_TOAN: 'Đã thanh toán',
}

/** UC-12, UC-16, UC-17, UC-18 (WF-12). Bộ lọc và khoản đang xem nằm trong URL. */
export function DebtsPage() {
  const actor = useActor()
  const capabilities = getDebtCapabilities(actor)
  const [params, setParams] = useSearchParams()
  const actorId = actor?.id ?? ''
  const scope = useMemo<DebtScope>(() => (capabilities.canViewAll ? { kind: 'ALL' } : { kind: 'MY_DELIVERIES', shipperId: actorId }), [capabilities.canViewAll, actorId])

  const today = todayIsoDate()
  const groupParam = params.get('group')
  const statusParam = params.get('status')
  const group = groupParam === 'LE' || groupParam === 'QUAN' ? groupParam : 'ALL'
  const status = STATUS_FILTERS.find((item) => item === statusParam) ?? 'ALL'
  const fromParam = params.get('from') ?? ''
  const toParam = params.get('to') ?? ''
  const rangeError = fromParam !== '' && toParam !== '' && isIsoDate(fromParam) && isIsoDate(toParam) && toParam < fromParam ? 'Ngày kết thúc phải từ ngày bắt đầu trở đi.' : null
  const dueFrom = isIsoDate(fromParam) && !rangeError ? fromParam : null
  const dueTo = isIsoDate(toParam) && !rangeError ? toParam : null
  const q = params.get('q') ?? ''
  const pageNumber = Number(params.get('page'))
  const page = Number.isInteger(pageNumber) && pageNumber > 0 ? pageNumber : 1
  const selectedId = params.get('id')
  const [searchText, setSearchText] = useState(q)
  const [paying, setPaying] = useState<ReceivableSummary | null>(null)
  const detailRef = useRef<HTMLDivElement>(null)

  const update = useCallback(
    (changes: Record<string, string | null>) =>
      setParams(
        (current) => {
          const next = new URLSearchParams(current)
          for (const [key, value] of Object.entries(changes)) {
            if (value === null || value === '') next.delete(key)
            else next.set(key, value)
          }
          if (!('page' in changes) && !('id' in changes)) next.delete('page')
          return next
        },
        { replace: true },
      ),
    [setParams],
  )

  useEffect(() => {
    if (searchText === q) return
    const timer = setTimeout(() => update({ q: searchText.trim() }), 300)
    return () => clearTimeout(timer)
  }, [searchText, q, update])

  const collectedFrom = dueFrom ?? `${today.slice(0, 8)}01`
  const collectedTo = dueTo ?? today

  const loadList = useCallback(
    () => debtService.list({ scope, q, group, status, dueFrom, dueTo, page, pageSize: PAGE_SIZE } satisfies ReceivableQuery),
    [scope, q, group, status, dueFrom, dueTo, page],
  )
  const list = useAsyncResource(loadList)

  const loadSummary = useCallback(() => debtService.summary({ scope, group, collectedFrom, collectedTo }), [scope, group, collectedFrom, collectedTo])
  const summary = useAsyncResource(loadSummary)

  const loadReminders = useCallback((): Promise<DebtReminders> => (capabilities.canViewAll ? debtService.reminders() : Promise.reject(new Error('Không có quyền xem nhắc nợ.'))), [capabilities.canViewAll])
  const reminders = useAsyncResource(loadReminders)

  const loadDetail = useCallback(() => (selectedId ? debtService.get(scope, selectedId) : Promise.resolve(null)), [scope, selectedId])
  const detailResource = useAsyncResource(loadDetail, { keepPreviousData: false })
  // Không để chi tiết của khoản khác (dữ liệu cũ còn giữ khi tải/lỗi) hiện lẫn cho khoản đang chọn.
  const detail = useMemo(
    () => ({ ...detailResource, data: detailResource.data?.id === selectedId ? detailResource.data : null }),
    [detailResource, selectedId],
  )

  useEffect(() => {
    if (selectedId && window.innerWidth < 1280) detailRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [selectedId])

  const outOfRange = list.data !== null && list.data.total > 0 && list.data.items.length === 0
  useEffect(() => {
    if (outOfRange) update({ page: null })
  }, [outOfRange, update])

  if (!capabilities.canViewAll && !capabilities.isShipperScope) return <ForbiddenPage />

  const hasFilter = q !== '' || group !== 'ALL' || status !== 'ALL' || fromParam !== '' || toParam !== ''
  const clearFilters = () => {
    setSearchText('')
    setParams((current) => {
      const next = new URLSearchParams()
      const id = current.get('id')
      if (id) next.set('id', id)
      return next
    }, { replace: true })
  }

  const refreshAll = () => {
    list.reload()
    summary.reload()
    if (capabilities.canViewAll) reminders.reload()
    detail.reload()
  }

  const showAttention = () => update({ status: 'ATTENTION', group: null, from: null, to: null, q: null })

  return (
    <div className="space-y-4">
      <PageHeader
        title={capabilities.isShipperScope ? 'Thu tiền đơn giao của tôi' : 'Công nợ'}
        description={
          capabilities.isShipperScope
            ? 'Chỉ hiện khoản nợ của các đơn giao cho bạn. Bạn không xem được công nợ toàn cửa hàng.'
            : 'Khách lẻ thu theo kỳ (gộp đơn), khách quán thu theo từng đơn. Hỗ trợ thanh toán một phần.'
        }
      />
      <DemoDataNotice scope="Công nợ và thanh toán" />

      {capabilities.canViewAll ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-busy={summary.status === 'loading'}>
            {summary.data ? (
              <>
                <KpiCard icon={Banknote} label="Tổng nợ" value={formatVnd(summary.data.totalOutstanding.amount)}>{summary.data.totalOutstanding.count} khoản chưa thu đủ</KpiCard>
                <KpiCard icon={CalendarClock} label="Đến hạn hôm nay" value={formatVnd(summary.data.dueToday.amount)} tone={summary.data.dueToday.count > 0 ? 'warning' : undefined}>{summary.data.dueToday.count} khoản</KpiCard>
                <KpiCard icon={TriangleAlert} label="Quá hạn" value={formatVnd(summary.data.overdue.amount)} tone={summary.data.overdue.count > 0 ? 'danger' : undefined}>{summary.data.overdue.count} khoản</KpiCard>
                <KpiCard icon={HandCoins} label="Đã thu trong kỳ" value={formatVnd(summary.data.collected.amount)}>
                  {summary.data.collected.count} lần thu, {formatDate(summary.data.collected.from)} – {formatDate(summary.data.collected.to)}
                </KpiCard>
              </>
            ) : summary.status === 'error' ? (
              <div className="sm:col-span-2 xl:col-span-4"><Card><ErrorState error={summary.error} onRetry={summary.reload} /></Card></div>
            ) : (
              <div className="sm:col-span-2 xl:col-span-4"><Card><LoadingBlock label="Đang tính tổng hợp…" /></Card></div>
            )}
          </div>
          <ReminderPanel resource={reminders} onOpen={(item) => update({ id: item.id })} onShowAll={showAttention} />
        </>
      ) : null}

      <Card>
        <div className="space-y-3 p-4">
          <div className={`grid gap-3 ${capabilities.canViewAll ? 'lg:grid-cols-[minmax(0,1.4fr)_11rem_14rem_9rem_9rem]' : 'lg:grid-cols-[minmax(0,1.4fr)_14rem_9rem_9rem]'}`}>
            <div className="space-y-1.5">
              <Label htmlFor="debt-search">Tìm khách / mã đơn</Label>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                <Input id="debt-search" type="search" className="pl-9" placeholder="Tên, mã khách hoặc mã đơn" value={searchText} onChange={(event) => setSearchText(event.target.value)} />
              </div>
            </div>
            {capabilities.canViewAll ? (
              <div className="space-y-1.5">
                <Label htmlFor="debt-group">Nhóm khách</Label>
                <Select value={group} onValueChange={(value) => update({ group: value === 'ALL' ? null : value })}>
                  <SelectTrigger id="debt-group"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">Tất cả</SelectItem>
                    <SelectItem value="LE">Khách lẻ (theo kỳ)</SelectItem>
                    <SelectItem value="QUAN">Khách quán (theo đơn)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            ) : null}
            <div className="space-y-1.5">
              <Label htmlFor="debt-status">Tình trạng</Label>
              <Select value={status} onValueChange={(value) => update({ status: value === 'ALL' ? null : value })}>
                <SelectTrigger id="debt-status"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {STATUS_FILTERS.map((item) => <SelectItem key={item} value={item}>{STATUS_LABELS[item]}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="debt-from">Hạn từ ngày</Label>
              <Input id="debt-from" type="date" value={fromParam} aria-invalid={Boolean(rangeError)} onChange={(event) => update({ from: event.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="debt-to">Đến ngày</Label>
              <Input id="debt-to" type="date" value={toParam} min={fromParam || undefined} aria-invalid={Boolean(rangeError)} onChange={(event) => update({ to: event.target.value })} />
            </div>
          </div>
          {rangeError ? <p role="alert" className="text-xs font-medium text-destructive">{rangeError}</p> : null}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-muted-foreground">
              Khoảng ngày lọc theo hạn thanh toán{capabilities.canViewAll ? ' và là khoảng tính “Đã thu trong kỳ” (mặc định: tháng này)' : ''}.
            </p>
            {hasFilter ? <Button variant="ghost" size="sm" onClick={clearFilters}><X className="h-4 w-4" aria-hidden="true" /> Xóa bộ lọc</Button> : null}
          </div>
        </div>
      </Card>

      <div className={selectedId ? 'grid grid-cols-[minmax(0,1fr)] items-start gap-4 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]' : undefined}>
        <Card aria-busy={list.status === 'loading'}>
          {list.status === 'error' && !list.data ? (
            <ErrorState error={list.error} onRetry={list.reload} />
          ) : !list.data ? (
            <LoadingBlock label="Đang tải danh sách công nợ…" />
          ) : list.data.total === 0 ? (
            hasFilter ? (
              <EmptyState icon={SearchX} title="Không có khoản nợ nào khớp bộ lọc" description="Thử bỏ bớt điều kiện lọc." action={<Button variant="outline" onClick={clearFilters}>Xóa bộ lọc</Button>} />
            ) : (
              <EmptyState icon={HandCoins} title={capabilities.isShipperScope ? 'Không có khoản cần thu từ đơn giao của bạn' : 'Chưa có công nợ'} description="Khoản nợ phát sinh khi đơn được ghi nợ." />
            )
          ) : (
            <>
              {list.status === 'error' ? <p role="alert" className="border-b px-4 py-2 text-sm text-destructive">Không làm mới được danh sách; đang hiển thị dữ liệu trước đó.</p> : null}
              <ReceivableTable
                items={list.data.items}
                selectedId={selectedId}
                canCollect={capabilities.canCollect}
                loading={list.status === 'loading'}
                onSelect={(item) => update({ id: item.id })}
                onCollect={(item) => {
                  update({ id: item.id })
                  setPaying(item)
                }}
              />
              <Pagination page={list.data.page} pageSize={list.data.pageSize} total={list.data.total} onPageChange={(next) => update({ page: next === 1 ? null : String(next) })} />
            </>
          )}
        </Card>

        {selectedId ? (
          <div ref={detailRef} className="scroll-mt-4">
            <ReceivableDetailPanel
              resource={detail}
              showCustomerLink={capabilities.canViewAll}
              canCollect={capabilities.canCollect}
              onClose={() => update({ id: null })}
              onCollect={(item) => setPaying(item)}
            />
          </div>
        ) : null}
      </div>

      {paying ? (
        <RecordPaymentDialog
          key={paying.id}
          receivable={paying}
          scope={scope}
          onClose={() => setPaying(null)}
          onPaid={refreshAll}
        />
      ) : null}
    </div>
  )
}
