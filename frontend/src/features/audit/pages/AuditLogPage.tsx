import { Download, Loader2, Lock, ShieldAlert } from 'lucide-react'
import { useEffect, useState } from 'react'
import { getErrorMessage } from '../../../shared/api/errors'
import { Pagination } from '../../../shared/components/Pagination'
import { useNotify } from '../../../shared/components/useNotify'
import { env } from '../../../shared/config/env'
import { formatDateTime } from '../../../shared/utils/format'
import { Badge, Button, Card } from '../../../shared/ui'
import { RolePreviewSelect } from '../../auth/components/RolePreviewSelect'
import { usePreviewUser } from '../../auth/usePreviewUser'
import { AuditDetailDialog } from '../components/AuditDetailDialog'
import { AuditFilterBar, type AuditFilterValues } from '../components/AuditFilterBar'
import { AuditLogTable } from '../components/AuditLogTable'
import { useAuditList } from '../hooks/useAuditList'
import { canViewAuditLog } from '../permissions'
import { auditService } from '../services/auditService'
import {
  AUDIT_PAGE_SIZE,
  type AuditActor,
  type AuditListParams,
  type AuditLogEntry,
  type AuditSortDirection,
  type AuditSortField,
} from '../types'
import { buildAuditCsv, downloadCsv } from '../utils/auditCsv'

const SEARCH_DEBOUNCE_MS = 300

const EMPTY_FILTERS: AuditFilterValues = {
  searchInput: '',
  actorId: 'ALL',
  module: 'ALL',
  action: 'ALL',
  dateFrom: '',
  dateTo: '',
}

function csvFilename(): string {
  const stamp = formatDateTime(new Date()).replace(/\D/g, '')
  return `nhat-ky-thao-tac-${stamp.slice(4, 8)}${stamp.slice(2, 4)}${stamp.slice(0, 2)}-${stamp.slice(8, 12)}.csv`
}

/** Nhật ký thao tác (WF-15, UC-22, BR-24). Chỉ đọc; chỉ ADMIN (quyền AUDIT_READ). */
export function AuditLogPage() {
  const notify = useNotify()
  const { user, canPreview, previewRole, setPreviewRole } = usePreviewUser()
  const allowed = canViewAuditLog(user)

  const [filters, setFilters] = useState<AuditFilterValues>(EMPTY_FILTERS)
  const [search, setSearch] = useState('')
  const [sortBy, setSortBy] = useState<AuditSortField>('occurredAt')
  const [sortDir, setSortDir] = useState<AuditSortDirection>('desc')
  const [page, setPage] = useState(1)
  const [detail, setDetail] = useState<AuditLogEntry | null>(null)
  const [exporting, setExporting] = useState(false)
  const [actors, setActors] = useState<AuditActor[]>([])
  const [actorsFailed, setActorsFailed] = useState(false)

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(filters.searchInput.trim())
      setPage(1)
    }, SEARCH_DEBOUNCE_MS)
    return () => clearTimeout(timer)
  }, [filters.searchInput])

  useEffect(() => {
    if (!allowed) return
    const controller = new AbortController()
    auditService
      .actors(controller.signal)
      .then((list) => {
        if (controller.signal.aborted) return
        setActors(list)
        setActorsFailed(false)
      })
      .catch(() => {
        if (!controller.signal.aborted) setActorsFailed(true)
      })
    return () => controller.abort()
  }, [allowed])

  const rangeError =
    filters.dateFrom && filters.dateTo && filters.dateFrom > filters.dateTo
      ? '“Từ ngày” phải trước hoặc bằng “Đến ngày”.'
      : null

  const params: AuditListParams = {
    search,
    actorId: filters.actorId,
    module: filters.module,
    action: filters.action,
    dateFrom: filters.dateFrom,
    dateTo: filters.dateTo,
    sortBy,
    sortDir,
    page,
    pageSize: AUDIT_PAGE_SIZE,
  }
  const { state, reload } = useAuditList(auditService, params, allowed && !rangeError)
  const data = state.data

  useEffect(() => {
    if (data && data.page !== page) setPage(data.page)
  }, [data, page])

  const hasFilter =
    filters.searchInput.trim() !== '' ||
    filters.actorId !== 'ALL' ||
    filters.module !== 'ALL' ||
    filters.action !== 'ALL' ||
    filters.dateFrom !== '' ||
    filters.dateTo !== ''

  const updateFilters = (patch: Partial<AuditFilterValues>) => {
    setFilters((current) => ({ ...current, ...patch }))
    if (!('searchInput' in patch)) setPage(1)
  }

  const clearFilters = () => {
    setFilters(EMPTY_FILTERS)
    setSearch('')
    setPage(1)
  }

  const handleSort = (field: AuditSortField) => {
    if (field === sortBy) {
      setSortDir((current) => (current === 'asc' ? 'desc' : 'asc'))
    } else {
      setSortBy(field)
      setSortDir(field === 'occurredAt' ? 'desc' : 'asc')
    }
    setPage(1)
  }

  const handleExport = async () => {
    setExporting(true)
    try {
      const { page: _page, pageSize: _pageSize, ...exportParams } = params
      const rows = await auditService.exportAll(exportParams)
      if (rows.length === 0) {
        notify({ title: 'Không có dữ liệu để xuất', description: 'Bộ lọc hiện tại không có bản ghi nào.', variant: 'error' })
        return
      }
      downloadCsv(csvFilename(), buildAuditCsv(rows))
      notify({ title: 'Đã xuất nhật ký', description: `${rows.length} bản ghi theo bộ lọc hiện tại.` })
    } catch (error) {
      notify({ title: 'Không xuất được nhật ký', description: getErrorMessage(error), variant: 'error' })
    } finally {
      setExporting(false)
    }
  }

  return (
    <div className="space-y-4">
      <header className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight">Nhật ký thao tác</h1>
            {env.useMock ? <Badge variant="warning">Dữ liệu demo</Badge> : null}
            <Badge variant="secondary"><Lock className="h-3 w-3" aria-hidden="true" />Chỉ đọc</Badge>
          </div>
          <p className="max-w-2xl text-sm text-muted-foreground">
            UC-22 · Ghi lại ai, lúc nào, giá trị cũ và mới của các thao tác thêm, sửa, hủy trên giá, kho, đơn, thanh toán, hạn mức nợ (BR-24).
          </p>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          {canPreview ? <RolePreviewSelect value={previewRole} onChange={setPreviewRole} /> : null}
          {allowed ? (
            <Button variant="outline" onClick={handleExport} disabled={exporting || Boolean(rangeError) || (data?.total ?? 0) === 0}>
              {exporting ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Download className="h-4 w-4" aria-hidden="true" />}
              Xuất CSV
            </Button>
          ) : null}
        </div>
      </header>

      {!allowed ? (
        <div role="alert" className="flex flex-col items-center gap-3 rounded-xl border bg-card px-4 py-14 text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-secondary text-muted-foreground">
            <ShieldAlert className="h-6 w-6" aria-hidden="true" />
          </span>
          <p className="font-semibold">Chỉ chủ cửa hàng (ADMIN) được xem nhật ký thao tác</p>
          <p className="max-w-md text-sm text-muted-foreground">
            {user === null
              ? 'Chưa có phiên đăng nhập. Đăng nhập (bước B1) để xem nhật ký theo quyền của tài khoản.'
              : 'Tài khoản này không có quyền AUDIT_READ. Liên hệ chủ cửa hàng nếu cần cấp quyền.'}
          </p>
        </div>
      ) : (
        <Card>
          <AuditFilterBar
            values={filters}
            actors={actors}
            actorsFailed={actorsFailed}
            rangeError={rangeError}
            hasFilter={hasFilter}
            onChange={updateFilters}
            onClear={clearFilters}
          />
          {rangeError ? (
            <p className="px-4 py-10 text-center text-sm text-muted-foreground">Sửa khoảng thời gian để xem nhật ký.</p>
          ) : (
            <>
              <AuditLogTable
                state={state}
                sortBy={sortBy}
                sortDir={sortDir}
                hasFilter={hasFilter}
                onSort={handleSort}
                onView={setDetail}
                onRetry={reload}
                onClearFilters={clearFilters}
              />
              {state.status !== 'error' && data ? (
                <Pagination page={data.page} pageSize={data.pageSize} total={data.total} noun="bản ghi" onPageChange={setPage} />
              ) : null}
            </>
          )}
        </Card>
      )}

      {detail ? <AuditDetailDialog entry={detail} onClose={() => setDetail(null)} /> : null}
    </div>
  )
}
