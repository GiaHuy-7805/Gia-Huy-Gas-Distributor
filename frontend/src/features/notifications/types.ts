export const NOTIFICATION_PERMISSION = 'NOTIFICATION_READ'

export type NotificationKind = 'DEBT_UPCOMING' | 'DEBT_DUE' | 'DEBT_OVERDUE' | 'LOW_STOCK' | 'PAYMENT_QR'

export const NOTIFICATION_KIND_LABELS: Record<NotificationKind, string> = {
  DEBT_UPCOMING: 'Nợ sắp đến hạn',
  DEBT_DUE: 'Nợ đến hạn',
  DEBT_OVERDUE: 'Nợ quá hạn',
  LOW_STOCK: 'Tồn kho thấp',
  PAYMENT_QR: 'Thanh toán VietQR',
}

export interface AppNotification {
  id: string
  kind: NotificationKind
  title: string
  message: string
  createdAt: string
  readAt: string | null
  link: string | null
}
