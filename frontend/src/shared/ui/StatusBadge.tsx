import { Badge } from './Badge'

export const STATUS_LABELS = {
  MOI: 'Mới',
  NHAP: 'Nháp',
  HOAN_THANH: 'Hoàn thành',
  HUY: 'Đã hủy',
  DA_TRA: 'Đã trả đủ',
  TRA_MOT_PHAN: 'Trả một phần',
  GHI_NO: 'Ghi nợ',
  CHUA_THANH_TOAN: 'Chưa thanh toán',
  CHUA_XAC_NHAN: 'Chưa xác nhận vỏ',
  DA_THU: 'Đã thu vỏ',
  MUON_VO: 'Mượn vỏ',
  THU_VO_MOI: 'Thu vỏ mới',
  V1: 'V1 · Đổi vỏ',
  V2: 'V2 · Mượn vỏ',
  V3: 'V3 · Cọc vỏ',
  V4: 'V4 · Có vỏ',
  LE: 'Khách lẻ',
  QUAN: 'Khách quán',
  VANG_LAI: 'Khách vãng lai',
  DANG_KINH_DOANH: 'Đang kinh doanh',
  NGUNG_KINH_DOANH: 'Ngừng kinh doanh',
  DANG_LAM: 'Đang làm',
  DA_NGHI: 'Đã nghỉ',
  CHUA_THU_HOI: 'Chưa thu hồi',
  DA_THU_HOI: 'Đã thu hồi',
  HOAT_DONG: 'Đang giao dịch',
  NGUNG: 'Ngừng giao dịch',
  DANG_GIU: 'Đang giữ cọc',
  DA_HOAN: 'Đã hoàn cọc',
  CHUA_DEN_HAN: 'Chưa đến hạn',
  DEN_HAN: 'Đến hạn hôm nay',
  QUA_HAN: 'Quá hạn',
  DA_THANH_TOAN: 'Đã thanh toán',
} as const

export type StatusCode = keyof typeof STATUS_LABELS

/** Keep every business-status color mapping in this single component. */
const STATUS_CLASSNAMES: Record<StatusCode, string> = {
  MOI: 'bg-status-new/10 text-status-new',
  NHAP: 'bg-status-new/10 text-status-new',
  HOAN_THANH: 'bg-status-completed/10 text-status-completed',
  HUY: 'bg-status-cancelled/10 text-status-cancelled',
  DA_TRA: 'bg-status-paid/10 text-status-paid',
  TRA_MOT_PHAN: 'bg-status-partial/15 text-status-partial',
  GHI_NO: 'bg-status-credit/10 text-status-credit',
  CHUA_THANH_TOAN: 'bg-status-credit/10 text-status-credit',
  CHUA_XAC_NHAN: 'bg-secondary text-muted-foreground',
  DA_THU: 'bg-success-soft text-success',
  MUON_VO: 'bg-warning-soft text-warning',
  THU_VO_MOI: 'bg-info-soft text-info',
  V1: 'bg-info-soft text-info',
  V2: 'bg-warning-soft text-warning',
  V3: 'bg-success-soft text-success',
  V4: 'bg-secondary text-secondary-foreground',
  LE: 'bg-secondary text-secondary-foreground',
  QUAN: 'bg-info-soft text-info',
  VANG_LAI: 'bg-muted text-muted-foreground',
  DANG_KINH_DOANH: 'bg-success-soft text-success',
  NGUNG_KINH_DOANH: 'bg-secondary text-muted-foreground',
  DANG_LAM: 'bg-success-soft text-success',
  DA_NGHI: 'bg-secondary text-muted-foreground',
  CHUA_THU_HOI: 'bg-warning-soft text-warning',
  DA_THU_HOI: 'bg-success-soft text-success',
  HOAT_DONG: 'bg-success-soft text-success',
  NGUNG: 'bg-secondary text-muted-foreground',
  DANG_GIU: 'bg-warning-soft text-warning',
  DA_HOAN: 'bg-success-soft text-success',
  CHUA_DEN_HAN: 'bg-info-soft text-info',
  DEN_HAN: 'bg-warning-soft text-warning',
  QUA_HAN: 'bg-destructive/10 text-destructive',
  DA_THANH_TOAN: 'bg-success-soft text-success',
}

interface StatusBadgeProps {
  status: StatusCode
  showDescription?: boolean
}

export function StatusBadge({ status, showDescription = false }: StatusBadgeProps) {
  const label = STATUS_LABELS[status]
  const visibleLabel = showDescription ? label : label.split(' · ')[0]

  return (
    <Badge variant="outline" className={STATUS_CLASSNAMES[status]}>
      {visibleLabel}
    </Badge>
  )
}
