import { CircleAlert, FilterX, Inbox, Pencil, Search, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { getErrorMessage } from '../../../shared/api/errors'
import { ConfirmDialog } from '../../../shared/components/ConfirmDialog'
import { Pagination } from '../../../shared/components/Pagination'
import { useNotify } from '../../../shared/components/useNotify'
import { formatDateTime, formatQuantity } from '../../../shared/utils/format'
import {
  Badge,
  Button,
  Card,
  Input,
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
} from '../../../shared/ui'
import { useCatalogCreated } from '../hooks/useCatalogAccess'
import { useCatalogList } from '../hooks/useCatalogList'
import type { CatalogAccess } from '../permissions'
import {
  CATALOG_STATUS_LABELS,
  WAREHOUSE_LABELS,
  type CatalogItem,
  type CatalogService,
  type CatalogStatus,
  type CatalogStatusFilter,
} from '../types'
import { CatalogFormDialog } from './CatalogFormDialog'

const PAGE_SIZE = 10
const SEARCH_DEBOUNCE_MS = 300

interface CatalogResourceViewProps {
  service: CatalogService
  /** `thương hiệu` hoặc `loại hàng`; dùng trong mọi câu chữ để hai tab dùng chung một giao diện. */
  noun: string
  /** Câu giải thích vai trò của danh mục này trong nghiệp vụ. */
  hint: string
  access: CatalogAccess
  /** Loại hàng: hiện cột Kho và khóa kho trong form sửa. */
  withWarehouse?: boolean
}

type FormState = CatalogItem | null

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1)
}

function StatusPill({ status }: { status: CatalogStatus }) {
  return <Badge variant={status === 'ACTIVE' ? 'success' : 'secondary'}>{CATALOG_STATUS_LABELS[status]}</Badge>
}

/** Giao diện CRUD dùng chung cho thương hiệu và loại hàng (WF-05, UC-03, BR-01). */
export function CatalogResourceView({ service, noun, hint, access, withWarehouse = false }: CatalogResourceViewProps) {
  const notify = useNotify()
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<CatalogStatusFilter>('ALL')
  const [page, setPage] = useState(1)
  const [form, setForm] = useState<FormState>(null)
  const [deleting, setDeleting] = useState<CatalogItem | null>(null)
  const [actionPending, setActionPending] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput.trim())
      setPage(1)
    }, SEARCH_DEBOUNCE_MS)
    return () => clearTimeout(timer)
  }, [searchInput])

  const { state, reload } = useCatalogList(service, { search, status: statusFilter, page, pageSize: PAGE_SIZE })
  const data = state.data

  // Mục mới được tạo từ nút "Tạo thêm" ở đầu trang: tải lại danh sách, giữ nguyên bộ lọc.
  const { createdVersion } = useCatalogCreated()
  const seenVersion = useRef(createdVersion)
  useEffect(() => {
    if (seenVersion.current === createdVersion) return
    seenVersion.current = createdVersion
    reload()
  }, [createdVersion, reload])

  // Backend/mock có thể kẹp trang (ví dụ xóa mục cuối của trang cuối).
  useEffect(() => {
    if (data && data.page !== page) setPage(data.page)
  }, [data, page])

  const hasFilter = searchInput.trim() !== '' || statusFilter !== 'ALL'
  const clearFilters = () => {
    setSearchInput('')
    setSearch('')
    setStatusFilter('ALL')
    setPage(1)
  }

  const showActions = access.canUpdate || access.canDelete
  const columnCount = 6 + (showActions ? 1 : 0) + (withWarehouse ? 1 : 0)

  const closeDelete = () => {
    setDeleting(null)
    setActionError(null)
  }

  const runDelete = async () => {
    if (!deleting) return
    setActionPending(true)
    setActionError(null)
    try {
      await service.remove(deleting.id)
      notify({ title: `Đã xóa ${noun}`, description: `${deleting.name} (${deleting.code})` })
      closeDelete()
      reload()
    } catch (error) {
      setActionError(getErrorMessage(error))
    } finally {
      setActionPending(false)
    }
  }

  /** Thay cho xóa khi mục đang được sản phẩm dùng: giữ liên kết, chỉ ngừng sử dụng. */
  const runDeactivate = async () => {
    if (!deleting) return
    setActionPending(true)
    setActionError(null)
    try {
      await service.update(deleting.id, {
        code: deleting.code,
        name: deleting.name,
        description: deleting.description,
        status: 'INACTIVE',
      })
      notify({ title: `Đã chuyển ${noun} sang Ngừng dùng`, description: `${deleting.name} (${deleting.code})` })
      closeDelete()
      reload()
    } catch (error) {
      setActionError(getErrorMessage(error))
    } finally {
      setActionPending(false)
    }
  }

  const deletingInUse = (deleting?.productCount ?? 0) > 0
  const canDeactivate = deletingInUse && deleting?.status === 'ACTIVE' && access.canUpdate

  return (
    <div className="space-y-4">
      <p className="max-w-2xl text-sm text-muted-foreground">{hint}</p>

      {!access.canCreate && !access.canUpdate && !access.canDelete ? (
        <p role="note" className="rounded-md border bg-muted/60 p-3 text-sm text-muted-foreground">
          Bạn chỉ có quyền xem {noun}. Liên hệ chủ cửa hàng để thêm, sửa.
        </p>
      ) : null}

      <Card>
        <div className="flex flex-col gap-3 border-b p-4 md:flex-row md:items-center">
          <div className="relative flex-1 md:max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <Input
              type="search"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder={`Tìm theo mã, tên ${noun}…`}
              aria-label={`Tìm ${noun}`}
              className="pl-9"
            />
          </div>
          <div className="w-full md:w-48">
            <Select
              value={statusFilter}
              onValueChange={(value) => {
                setStatusFilter(value as CatalogStatusFilter)
                setPage(1)
              }}
            >
              <SelectTrigger aria-label="Lọc theo trạng thái"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Mọi trạng thái</SelectItem>
                <SelectItem value="ACTIVE">{CATALOG_STATUS_LABELS.ACTIVE}</SelectItem>
                <SelectItem value="INACTIVE">{CATALOG_STATUS_LABELS.INACTIVE}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          {hasFilter ? (
            <Button variant="ghost" onClick={clearFilters}>
              <FilterX className="h-4 w-4" aria-hidden="true" />
              Xóa lọc
            </Button>
          ) : null}
        </div>

        {state.status === 'error' ? (
          <div role="alert" className="flex flex-col items-center gap-3 px-4 py-12 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-destructive/10 text-destructive">
              <CircleAlert className="h-6 w-6" aria-hidden="true" />
            </span>
            <div className="space-y-1">
              <p className="font-semibold">Không tải được danh sách {noun}</p>
              <p className="max-w-md text-sm text-muted-foreground">{getErrorMessage(state.error)}</p>
            </div>
            <Button variant="outline" onClick={reload}>Thử lại</Button>
          </div>
        ) : (
          <>
            <Table aria-busy={state.status === 'loading'}>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Mã</TableHead>
                  <TableHead>{capitalize(noun)}</TableHead>
                  {withWarehouse ? <TableHead>Kho</TableHead> : null}
                  <TableHead className="hidden md:table-cell">Mô tả</TableHead>
                  <TableHead className="text-right">Sản phẩm dùng</TableHead>
                  <TableHead>Trạng thái</TableHead>
                  <TableHead className="hidden lg:table-cell">Cập nhật</TableHead>
                  {showActions ? <TableHead className="text-right"><span className="sr-only">Thao tác</span></TableHead> : null}
                </TableRow>
              </TableHeader>
              <TableBody>
                {state.status === 'loading' && !data
                  ? Array.from({ length: 5 }, (_, index) => (
                      <TableRow key={index} className="hover:bg-transparent">
                        <TableCell colSpan={columnCount}>
                          <div className="h-5 animate-pulse rounded bg-muted" />
                          <span className="sr-only">Đang tải…</span>
                        </TableCell>
                      </TableRow>
                    ))
                  : null}

                {data && data.items.length === 0 ? (
                  <TableRow className="hover:bg-transparent">
                    <TableCell colSpan={columnCount}>
                      <div className="flex flex-col items-center gap-3 py-10 text-center">
                        <span className="flex h-12 w-12 items-center justify-center rounded-full bg-secondary text-muted-foreground">
                          <Inbox className="h-6 w-6" aria-hidden="true" />
                        </span>
                        {hasFilter ? (
                          <>
                            <p className="font-semibold">Không có {noun} phù hợp</p>
                            <Button variant="outline" size="sm" onClick={clearFilters}>Xóa lọc</Button>
                          </>
                        ) : (
                          <>
                            <p className="font-semibold">Chưa có {noun} nào</p>
                            {access.canCreate ? <p className="text-sm text-muted-foreground">Dùng nút “Tạo thêm” ở đầu trang.</p> : null}
                          </>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ) : null}

                {data?.items.map((item) => (
                  <TableRow key={item.id} className={state.status === 'loading' ? 'opacity-60' : undefined}>
                    <TableCell className="font-mono text-xs">{item.code}</TableCell>
                    <TableCell className="font-semibold">{item.name}</TableCell>
                    {withWarehouse ? <TableCell className="whitespace-nowrap">{item.warehouse ? WAREHOUSE_LABELS[item.warehouse] : '—'}</TableCell> : null}
                    <TableCell className="hidden max-w-xs truncate text-muted-foreground md:table-cell" title={item.description}>
                      {item.description || '—'}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{formatQuantity(item.productCount)}</TableCell>
                    <TableCell><StatusPill status={item.status} /></TableCell>
                    <TableCell className="hidden whitespace-nowrap text-muted-foreground lg:table-cell">{formatDateTime(item.updatedAt)}</TableCell>
                    {showActions ? (
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-1">
                          {access.canUpdate ? (
                            <Button variant="ghost" size="icon" onClick={() => setForm(item)} aria-label={`Sửa ${item.name}`} title="Sửa">
                              <Pencil className="h-4 w-4" aria-hidden="true" />
                            </Button>
                          ) : null}
                          {access.canDelete ? (
                            <Button
                              variant="ghost"
                              size="icon"
                              className="text-destructive hover:bg-destructive/10"
                              onClick={() => setDeleting(item)}
                              aria-label={`Xóa ${item.name}`}
                              title="Xóa"
                            >
                              <Trash2 className="h-4 w-4" aria-hidden="true" />
                            </Button>
                          ) : null}
                        </div>
                      </TableCell>
                    ) : null}
                  </TableRow>
                ))}
              </TableBody>
            </Table>

            {data ? <Pagination page={data.page} pageSize={data.pageSize} total={data.total} noun={noun} onPageChange={setPage} /> : null}
          </>
        )}
      </Card>

      {form ? (
        <CatalogFormDialog
          key={form.id}
          item={form}
          withWarehouse={withWarehouse}
          noun={noun}
          service={service}
          onClose={() => setForm(null)}
          onSaved={reload}
        />
      ) : null}

      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => (open ? undefined : closeDelete())}
        destructive={!deletingInUse}
        loading={actionPending}
        errorMessage={actionError}
        title={deletingInUse ? `Không thể xóa ${noun} đang được dùng` : `Xóa ${noun} “${deleting?.name ?? ''}”?`}
        description={
          deletingInUse ? (
            <>
              <p>
                <strong>{deleting?.name}</strong> đang được <strong>{deleting?.productCount} sản phẩm</strong> sử dụng. Xóa sẽ làm các sản phẩm đó mất liên kết nên hệ thống không cho phép.
              </p>
              {canDeactivate ? (
                <p>Bạn có thể chuyển sang “Ngừng dùng”: các sản phẩm hiện có vẫn giữ liên kết, chỉ ngừng dùng cho mục mới.</p>
              ) : (
                <p>{deleting?.status === 'INACTIVE' ? 'Mục này đã ở trạng thái “Ngừng dùng”.' : 'Bạn không có quyền ngừng sử dụng mục này.'}</p>
              )}
            </>
          ) : (
            <>
              <p>
                <strong>{deleting?.name}</strong> ({deleting?.code}) sẽ bị xóa khỏi danh mục. Hiện chưa có sản phẩm nào sử dụng nên không ảnh hưởng tới sản phẩm.
              </p>
              <p>Hành động này không thể hoàn tác.</p>
            </>
          )
        }
        confirmLabel={deletingInUse ? (canDeactivate ? 'Chuyển sang Ngừng dùng' : 'Đã hiểu') : `Xóa ${noun}`}
        onConfirm={deletingInUse ? (canDeactivate ? runDeactivate : closeDelete) : runDelete}
      />
    </div>
  )
}
