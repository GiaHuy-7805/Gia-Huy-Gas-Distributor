import { ArrowDown, ArrowUp, ArrowUpDown, CircleAlert, Eye, Inbox } from 'lucide-react'
import { getErrorMessage } from '../../../shared/api/errors'
import { formatDateTime } from '../../../shared/utils/format'
import { Badge, Button, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../../shared/ui'
import { ROLE_LABELS } from '../../auth/types'
import type { AuditListState } from '../hooks/useAuditList'
import { AUDIT_MODULE_LABELS, type AuditLogEntry, type AuditSortDirection, type AuditSortField } from '../types'
import { AuditActionBadge } from './AuditActionBadge'

interface AuditLogTableProps {
  state: AuditListState
  sortBy: AuditSortField
  sortDir: AuditSortDirection
  hasFilter: boolean
  onSort: (field: AuditSortField) => void
  onView: (entry: AuditLogEntry) => void
  onRetry: () => void
  onClearFilters: () => void
}

interface SortableHeadProps {
  field: AuditSortField
  label: string
  sortBy: AuditSortField
  sortDir: AuditSortDirection
  onSort: (field: AuditSortField) => void
  className?: string
}

function SortableHead({ field, label, sortBy, sortDir, onSort, className }: SortableHeadProps) {
  const active = sortBy === field
  const Icon = !active ? ArrowUpDown : sortDir === 'asc' ? ArrowUp : ArrowDown
  return (
    <TableHead className={className} aria-sort={!active ? 'none' : sortDir === 'asc' ? 'ascending' : 'descending'}>
      <button
        type="button"
        onClick={() => onSort(field)}
        className="inline-flex items-center gap-1 rounded-sm uppercase tracking-wide hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        aria-label={`Sắp xếp theo ${label.toLowerCase()}`}
      >
        {label}
        <Icon className={active ? 'h-3.5 w-3.5 text-primary' : 'h-3.5 w-3.5 opacity-60'} aria-hidden="true" />
      </button>
    </TableHead>
  )
}

const COLUMN_COUNT = 9

export function AuditLogTable({ state, sortBy, sortDir, hasFilter, onSort, onView, onRetry, onClearFilters }: AuditLogTableProps) {
  if (state.status === 'error') {
    return (
      <div role="alert" className="flex flex-col items-center gap-3 px-4 py-12 text-center">
        <span className="flex h-12 w-12 items-center justify-center rounded-full bg-destructive/10 text-destructive">
          <CircleAlert className="h-6 w-6" aria-hidden="true" />
        </span>
        <div className="space-y-1">
          <p className="font-semibold">Không tải được nhật ký thao tác</p>
          <p className="max-w-md text-sm text-muted-foreground">{getErrorMessage(state.error)}</p>
        </div>
        <Button variant="outline" onClick={onRetry}>Thử lại</Button>
      </div>
    )
  }

  const data = state.data
  const sortProps = { sortBy, sortDir, onSort }

  return (
    <Table aria-busy={state.status === 'loading'}>
      <TableHeader>
        <TableRow className="hover:bg-transparent">
          <TableHead className="w-12 text-center">STT</TableHead>
          <SortableHead field="occurredAt" label="Thời gian" {...sortProps} />
          <SortableHead field="actorName" label="Người thao tác" {...sortProps} />
          <TableHead className="hidden md:table-cell">Vai trò</TableHead>
          <SortableHead field="module" label="Module" {...sortProps} />
          <SortableHead field="action" label="Hành động" {...sortProps} />
          <TableHead>Đối tượng</TableHead>
          <TableHead className="hidden lg:table-cell">Mô tả</TableHead>
          <TableHead className="text-right"><span className="sr-only">Chi tiết</span></TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {state.status === 'loading' && !data
          ? Array.from({ length: 6 }, (_, index) => (
              <TableRow key={index} className="hover:bg-transparent">
                <TableCell colSpan={COLUMN_COUNT}>
                  <div className="h-5 animate-pulse rounded bg-muted" />
                  <span className="sr-only">Đang tải…</span>
                </TableCell>
              </TableRow>
            ))
          : null}

        {data && data.items.length === 0 ? (
          <TableRow className="hover:bg-transparent">
            <TableCell colSpan={COLUMN_COUNT}>
              <div className="flex flex-col items-center gap-3 py-10 text-center">
                <span className="flex h-12 w-12 items-center justify-center rounded-full bg-secondary text-muted-foreground">
                  <Inbox className="h-6 w-6" aria-hidden="true" />
                </span>
                <p className="font-semibold">{hasFilter ? 'Không có bản ghi phù hợp bộ lọc' : 'Chưa có thao tác nào được ghi nhật ký'}</p>
                {hasFilter ? <Button variant="outline" size="sm" onClick={onClearFilters}>Xóa lọc</Button> : null}
              </div>
            </TableCell>
          </TableRow>
        ) : null}

        {data?.items.map((entry, index) => (
          <TableRow
            key={entry.id}
            className={state.status === 'loading' ? 'cursor-pointer opacity-60' : 'cursor-pointer'}
            onClick={(event) => {
              const target = event.target as HTMLElement
              if (event.currentTarget.contains(target) && !target.closest('a,button')) onView(entry)
            }}
          >
            <TableCell className="text-center text-xs tabular-nums text-muted-foreground">
              {(data.page - 1) * data.pageSize + index + 1}
            </TableCell>
            <TableCell className="whitespace-nowrap">{formatDateTime(entry.occurredAt)}</TableCell>
            <TableCell className="font-semibold">{entry.actorName}</TableCell>
            <TableCell className="hidden md:table-cell"><Badge variant="secondary">{ROLE_LABELS[entry.actorRole]}</Badge></TableCell>
            <TableCell className="whitespace-nowrap">{AUDIT_MODULE_LABELS[entry.module]}</TableCell>
            <TableCell><AuditActionBadge action={entry.action} /></TableCell>
            <TableCell>
              <span className="block">{entry.targetType}</span>
              <span className="font-mono text-xs text-muted-foreground">{entry.targetCode}</span>
            </TableCell>
            <TableCell className="hidden max-w-xs truncate text-muted-foreground lg:table-cell" title={entry.description}>{entry.description}</TableCell>
            <TableCell className="text-right">
              <Button variant="ghost" size="icon" onClick={() => onView(entry)} aria-label={`Xem chi tiết thao tác ${entry.targetCode}`} title="Xem chi tiết">
                <Eye className="h-4 w-4" aria-hidden="true" />
              </Button>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}
