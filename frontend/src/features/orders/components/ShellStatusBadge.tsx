import { Badge } from '../../../shared/ui'
import { SHELL_STATUS_LABELS } from '../lib/labels'
import type { OrderShellStatus } from '../types'

const VARIANT = { CHUA_XAC_NHAN: 'secondary', MUA_VO: 'info', DA_THU: 'success', MUON_VO: 'warning' } as const

export function ShellStatusBadge({ status }: { status: OrderShellStatus }) {
  return <Badge variant={VARIANT[status]}>{SHELL_STATUS_LABELS[status]}</Badge>
}
