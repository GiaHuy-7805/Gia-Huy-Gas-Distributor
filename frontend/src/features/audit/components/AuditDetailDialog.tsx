import { ArrowRight } from 'lucide-react'
import { formatDateTime } from '../../../shared/utils/format'
import {
  Badge,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../../../shared/ui'
import { ROLE_LABELS } from '../../auth/types'
import { AUDIT_ACTION_LABELS, AUDIT_MODULE_LABELS, type AuditLogEntry } from '../types'
import { formatAuditValue } from '../utils/auditCsv'
import { AuditActionBadge } from './AuditActionBadge'

interface AuditDetailDialogProps {
  entry: AuditLogEntry
  onClose: () => void
}

/** Chi tiết một bản ghi (chỉ đọc): thông tin chung và so sánh giá trị cũ/mới. */
export function AuditDetailDialog({ entry, onClose }: AuditDetailDialogProps) {
  return (
    <Dialog open onOpenChange={(open) => (open ? undefined : onClose())}>
      <DialogContent className="max-h-[calc(100vh-2rem)] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <div className="flex flex-wrap items-center gap-2 pr-6">
            <DialogTitle>Chi tiết thao tác</DialogTitle>
            <AuditActionBadge action={entry.action} />
          </div>
          <DialogDescription>{entry.description}</DialogDescription>
        </DialogHeader>

        <dl className="mt-4 grid gap-x-6 gap-y-3 text-sm sm:grid-cols-[9rem_1fr]">
          <dt className="font-semibold text-muted-foreground">Thời gian</dt>
          <dd>{formatDateTime(entry.occurredAt)}</dd>
          <dt className="font-semibold text-muted-foreground">Người thao tác</dt>
          <dd className="flex flex-wrap items-center gap-2">
            {entry.actorName}
            <Badge variant="secondary">{ROLE_LABELS[entry.actorRole]}</Badge>
          </dd>
          <dt className="font-semibold text-muted-foreground">Module</dt>
          <dd>{AUDIT_MODULE_LABELS[entry.module]}</dd>
          <dt className="font-semibold text-muted-foreground">Hành động</dt>
          <dd>{AUDIT_ACTION_LABELS[entry.action]}</dd>
          <dt className="font-semibold text-muted-foreground">Đối tượng</dt>
          <dd>
            {entry.targetType} <span className="ml-1 rounded bg-muted px-1.5 py-0.5 font-mono text-xs">{entry.targetCode}</span>
          </dd>
          {entry.reason ? (
            <>
              <dt className="font-semibold text-muted-foreground">Lý do</dt>
              <dd>{entry.reason}</dd>
            </>
          ) : null}
          <dt className="font-semibold text-muted-foreground">Mã bản ghi</dt>
          <dd className="font-mono text-xs text-muted-foreground">{entry.id}</dd>
        </dl>

        <section className="mt-6" aria-labelledby="audit-diff-title">
          <h3 id="audit-diff-title" className="mb-2 text-sm font-semibold">Giá trị cũ và mới</h3>
          {entry.changes.length === 0 ? (
            <p className="rounded-md border bg-muted/60 p-3 text-sm text-muted-foreground">Bản ghi này không có chi tiết thay đổi.</p>
          ) : (
            <div className="rounded-lg border">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead>Trường</TableHead>
                    <TableHead>Giá trị cũ</TableHead>
                    <TableHead className="w-6"><span className="sr-only">Đổi thành</span></TableHead>
                    <TableHead>Giá trị mới</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {entry.changes.map((change) => (
                    <TableRow key={change.field}>
                      <TableCell className="font-semibold">{change.label}</TableCell>
                      <TableCell>
                        <span className="rounded bg-destructive/10 px-1.5 py-0.5 text-destructive">{formatAuditValue(change.oldValue, change.valueType)}</span>
                      </TableCell>
                      <TableCell className="px-0 text-muted-foreground"><ArrowRight className="h-4 w-4" aria-hidden="true" /></TableCell>
                      <TableCell>
                        <span className="rounded bg-success-soft px-1.5 py-0.5 text-success">{formatAuditValue(change.newValue, change.valueType)}</span>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </section>
        <p className="mt-4 text-xs text-muted-foreground">Nhật ký chỉ đọc: không thể sửa hoặc xóa bản ghi.</p>
      </DialogContent>
    </Dialog>
  )
}
