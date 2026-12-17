import { FilterX, Search } from 'lucide-react'
import {
  Button,
  Input,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../../../shared/ui'
import {
  AUDIT_ACTION_LABELS,
  AUDIT_ACTIONS,
  AUDIT_MODULE_LABELS,
  AUDIT_MODULES,
  type AuditAction,
  type AuditActor,
  type AuditModule,
} from '../types'
import { ROLE_LABELS } from '../../auth/types'

export interface AuditFilterValues {
  searchInput: string
  actorId: string
  module: AuditModule | 'ALL'
  action: AuditAction | 'ALL'
  dateFrom: string
  dateTo: string
}

interface AuditFilterBarProps {
  values: AuditFilterValues
  actors: readonly AuditActor[]
  actorsFailed: boolean
  rangeError: string | null
  hasFilter: boolean
  onChange: (patch: Partial<AuditFilterValues>) => void
  onClear: () => void
}

export function AuditFilterBar({ values, actors, actorsFailed, rangeError, hasFilter, onChange, onClear }: AuditFilterBarProps) {
  return (
    <div className="space-y-3 border-b p-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="space-y-1.5 sm:col-span-2 lg:col-span-1">
          <Label htmlFor="audit-search">Tìm kiếm</Label>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <Input
              id="audit-search"
              type="search"
              value={values.searchInput}
              onChange={(event) => onChange({ searchInput: event.target.value })}
              placeholder="Mã đơn, mã khách, mô tả…"
              className="pl-9"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="audit-actor">Người thao tác</Label>
          <Select value={values.actorId} onValueChange={(value) => onChange({ actorId: value })} disabled={actorsFailed}>
            <SelectTrigger id="audit-actor"><SelectValue placeholder={actorsFailed ? 'Không tải được danh sách' : undefined} /></SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">Mọi người dùng</SelectItem>
              {actors.map((actor) => (
                <SelectItem key={actor.id} value={actor.id}>{actor.name} · {ROLE_LABELS[actor.role]}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="audit-module">Module</Label>
          <Select value={values.module} onValueChange={(value) => onChange({ module: value as AuditModule | 'ALL' })}>
            <SelectTrigger id="audit-module"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">Mọi module</SelectItem>
              {AUDIT_MODULES.map((module) => (
                <SelectItem key={module} value={module}>{AUDIT_MODULE_LABELS[module]}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="audit-action">Loại thao tác</Label>
          <Select value={values.action} onValueChange={(value) => onChange({ action: value as AuditAction | 'ALL' })}>
            <SelectTrigger id="audit-action"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">Mọi thao tác</SelectItem>
              {AUDIT_ACTIONS.map((action) => (
                <SelectItem key={action} value={action}>{AUDIT_ACTION_LABELS[action]}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="grid flex-1 gap-3 sm:max-w-md sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="audit-from">Từ ngày</Label>
            <Input
              id="audit-from"
              type="date"
              value={values.dateFrom}
              max={values.dateTo || undefined}
              onChange={(event) => onChange({ dateFrom: event.target.value })}
              aria-invalid={rangeError ? true : undefined}
              aria-describedby={rangeError ? 'audit-range-error' : undefined}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="audit-to">Đến ngày</Label>
            <Input
              id="audit-to"
              type="date"
              value={values.dateTo}
              min={values.dateFrom || undefined}
              onChange={(event) => onChange({ dateTo: event.target.value })}
              aria-invalid={rangeError ? true : undefined}
              aria-describedby={rangeError ? 'audit-range-error' : undefined}
            />
          </div>
        </div>
        {hasFilter ? (
          <Button variant="ghost" onClick={onClear}>
            <FilterX className="h-4 w-4" aria-hidden="true" />
            Xóa lọc
          </Button>
        ) : null}
      </div>
      {rangeError ? <p id="audit-range-error" role="alert" className="text-sm text-destructive">{rangeError}</p> : null}
    </div>
  )
}
