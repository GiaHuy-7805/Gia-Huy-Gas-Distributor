import { Badge } from '../../../shared/ui'
import { AUDIT_ACTION_LABELS, type AuditAction } from '../types'

const VARIANTS = { CREATE: 'success', UPDATE: 'info', CANCEL: 'destructive' } as const

export function AuditActionBadge({ action }: { action: AuditAction }) {
  return <Badge variant={VARIANTS[action]}>{AUDIT_ACTION_LABELS[action]}</Badge>
}
