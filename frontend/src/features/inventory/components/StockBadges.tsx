import { Badge } from '../../../shared/ui'
import { MOVEMENT_LABELS, type MovementType } from '../types'
import type { StockStatus } from '../utils/inventory'

const STATUS_LABEL: Record<StockStatus, string> = { OUT: 'Hết hàng', LOW: 'Dưới mức tối thiểu', OK: 'Đủ' }

export function StockStatusBadge({ status }: { status: StockStatus }) {
  const variant = status === 'OUT' ? 'destructive' : status === 'LOW' ? 'warning' : 'success'
  return <Badge variant={variant}>{STATUS_LABEL[status]}</Badge>
}

const MOVEMENT_VARIANT: Record<MovementType, 'success' | 'info' | 'default' | 'warning' | 'secondary'> = {
  NHAP: 'success',
  BAN: 'info',
  THU_HOI_VO: 'default',
  DIEU_CHINH: 'warning',
  HUY_DON_HOAN_TON: 'secondary',
}

export function MovementTypeBadge({ type }: { type: MovementType }) {
  return <Badge variant={MOVEMENT_VARIANT[type]}>{MOVEMENT_LABELS[type]}</Badge>
}
