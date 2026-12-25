import { apiRequest } from '../../../shared/api/httpClient'
import { selectAdapter } from '../../../shared/api/serviceAdapter'
import { notificationMockAdapter } from '../mocks/notificationMock'
import type { AppNotification } from '../types'

export interface NotificationService {
  list(signal?: AbortSignal): Promise<AppNotification[]>
  markRead(id: string): Promise<AppNotification>
  markAllRead(): Promise<void>
}

export const NOTIFICATION_CAPABILITIES = { readState: true } as const

const liveNotificationAdapter: NotificationService = {
  list: (signal) => apiRequest<AppNotification[]>('/api/v1/notifications', { signal }),
  async markRead(id) {
    await apiRequest<void>(`/api/v1/notifications/${id}/read`, { method: 'POST' })
    const all = await apiRequest<AppNotification[]>('/api/v1/notifications')
    const found = all.find((item) => item.id === id)
    if (found) return found
    return { id, kind: 'DEBT_DUE', title: '', message: '', createdAt: new Date().toISOString(), readAt: new Date().toISOString(), link: null }
  },
  markAllRead: () => apiRequest<void>('/api/v1/notifications/read-all', { method: 'POST' }),
}

export const notificationService: NotificationService = selectAdapter<NotificationService>({
  mock: notificationMockAdapter,
  live: liveNotificationAdapter,
})
