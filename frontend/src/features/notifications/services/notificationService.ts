import { env } from '../../../shared/config/env'
import { createUnavailableAdapter, selectAdapter } from '../../../shared/api/serviceAdapter'
import { notificationMockAdapter } from '../mocks/notificationMock'
import type { AppNotification } from '../types'

/**
 * Ranh giới dữ liệu cho Trung tâm thông báo (BR-14, BR-22, UC-18, UC-20).
 * Backend HIỆN CHƯA CÓ API thông báo, nên chỉ chạy với `VITE_USE_MOCK=true`; ở chế độ thật mọi lời gọi báo `NOT_IMPLEMENTED`.
 */
export interface NotificationService {
  list(signal?: AbortSignal): Promise<AppNotification[]>
  markRead(id: string): Promise<AppNotification>
  markAllRead(): Promise<void>
}

/**
 * Trạng thái đã đọc/chưa đọc chỉ hiển thị khi API hỗ trợ. Hiện chỉ mock hỗ trợ;
 * khi backend có API, đặt `readState` theo khả năng thật của API đó.
 */
export const NOTIFICATION_CAPABILITIES = { readState: env.useMock } as const

export const notificationService: NotificationService = selectAdapter<NotificationService>({
  mock: notificationMockAdapter,
  live: createUnavailableAdapter<NotificationService>(
    'notificationService',
    'Backend chưa có API thông báo; chỉ dùng được với VITE_USE_MOCK=true.',
  ),
})
