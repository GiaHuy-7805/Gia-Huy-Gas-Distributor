/** Mã quyền xem thông báo do backend cấp (V2): chỉ ADMIN, MANAGER có tài khoản và nhận thông báo. */
export const NOTIFICATION_PERMISSION = 'NOTIFICATION_READ'

/**
 * Loại thông báo theo BR-14 (nợ đến hạn, quá hạn) và BR-22 (tồn kho dưới mức tối thiểu).
 * Danh sách loại có thể đổi khi backend chốt API thông báo.
 */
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
  /** Văn bản thuần, không HTML. Không chứa số điện thoại, địa chỉ, token hay mã định danh cá nhân. */
  message: string
  /** ISO-8601 UTC. */
  createdAt: string
  /** `null` = chưa đọc. */
  readAt: string | null
  /** Đường dẫn nội bộ của ứng dụng để xem chi tiết (không kèm dữ liệu nhạy cảm trên URL). */
  link: string | null
}
