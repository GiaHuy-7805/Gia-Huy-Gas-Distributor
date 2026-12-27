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
  MOI: 'border-status-new/25 bg-status-new/12 text-status-new',
  NHAP: 'border-status-new/25 bg-status-new/12 text-status-new',
  HOAN_THANH: 'border-status-completed/25 bg-status-completed/12 text-status-completed',
  HUY: 'border-status-cancelled/25 bg-status-cancelled/12 text-status-cancelled',
  DA_TRA: 'border-status-paid/25 bg-status-paid/12 text-status-paid',
  TRA_MOT_PHAN: 'border-status-partial/25 bg-status-partial/15 text-status-partial',
  GHI_NO: 'border-status-credit/25 bg-status-credit/12 text-status-credit',
  CHUA_THANH_TOAN: 'border-status-credit/25 bg-status-credit/12 text-status-credit',
  CHUA_XAC_NHAN: 'border-border/70 bg-secondary/90 text-muted-foreground',
  DA_THU: 'border-success/25 bg-success-soft text-success',
  MUON_VO: 'border-warning/25 bg-warning-soft text-warning',
  THU_VO_MOI: 'border-info/25 bg-info-soft text-info',
  V1: 'border-info/25 bg-info-soft text-info',
  V2: 'border-warning/25 bg-warning-soft text-warning',
  V3: 'border-success/25 bg-success-soft text-success',
  V4: 'border-border/70 bg-secondary/90 text-secondary-foreground',
  LE: 'border-border/70 bg-secondary/90 text-secondary-foreground',
  QUAN: 'border-info/25 bg-info-soft text-info',
  VANG_LAI: 'border-border/60 bg-muted text-muted-foreground',
  DANG_KINH_DOANH: 'border-success/25 bg-success-soft text-success',
  NGUNG_KINH_DOANH: 'border-border/70 bg-secondary/90 text-muted-foreground',
  DANG_LAM: 'border-success/25 bg-success-soft text-success',
  DA_NGHI: 'border-border/70 bg-secondary/90 text-muted-foreground',
  CHUA_THU_HOI: 'border-warning/25 bg-warning-soft text-warning',
  DA_THU_HOI: 'border-success/25 bg-success-soft text-success',
  HOAT_DONG: 'border-success/25 bg-success-soft text-success',
  NGUNG: 'border-border/70 bg-secondary/90 text-muted-foreground',
  DANG_GIU: 'border-warning/25 bg-warning-soft text-warning',
  DA_HOAN: 'border-success/25 bg-success-soft text-success',
  CHUA_DEN_HAN: 'border-info/25 bg-info-soft text-info',
  DEN_HAN: 'border-warning/25 bg-warning-soft text-warning',
  QUA_HAN: 'border-destructive/25 bg-destructive/12 text-destructive',
  DA_THANH_TOAN: 'border-success/25 bg-success-soft text-success',
}

interface StatusBadgeProps {
  status: StatusCode
  showDescription?: boolean
}

export function StatusBadge({ status, showDescription = false }: StatusBadgeProps) {
  const label = STATUS_LABELS[status]
  const visibleLabel = showDescription ? label : label.split(' · ')[0]

  return (
    <Badge variant="outline" className={`gap-1.5 font-semibold ${STATUS_CLASSNAMES[status]}`}>
      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-current" aria-hidden="true" />
      {visibleLabel}
    </Badge>
  )
}
