import { ApiError } from '../../../shared/api/ApiError'
import type { NotificationService } from '../services/notificationService'
import type { AppNotification } from '../types'

/**
 * THÔNG BÁO DEMO (không phải số liệu thật), tạo theo thời điểm hiện tại để giờ hiển thị hợp lý.
 * Nội dung cố ý chỉ gồm tên khách/mặt hàng và số tiền cần để hành động; không có số điện thoại, địa chỉ, token.
 */
const MINUTE = 60_000
const ago = (minutes: number) => new Date(Date.now() - minutes * MINUTE).toISOString()

function seed(): AppNotification[] {
  return [
    { id: 'n-1', kind: 'DEBT_OVERDUE', title: 'Nợ quá hạn 3 ngày', message: 'Quán Phở 24 còn nợ 2.400.000đ, quá hạn thanh toán 3 ngày.', createdAt: ago(25), readAt: null, link: '/debts' },
    { id: 'n-2', kind: 'DEBT_DUE', title: 'Nợ đến hạn ngày mai', message: 'Chị Hoa có khoản nợ 210.000đ đến hạn vào ngày mai.', createdAt: ago(95), readAt: null, link: '/debts' },
    { id: 'n-3', kind: 'LOW_STOCK', title: 'Gas nhỏ dưới mức tồn tối thiểu', message: 'Gas nhỏ còn 8 bình đầy, thấp hơn mức tối thiểu 20 bình. Cân nhắc nhập thêm.', createdAt: ago(240), readAt: null, link: '/inventory' },
    { id: 'n-4', kind: 'DEBT_DUE', title: 'Nợ đến hạn hôm nay', message: 'Kỳ thu nợ của khách lẻ Anh Tùng kết thúc hôm nay, tổng nợ 540.000đ.', createdAt: ago(60 * 20), readAt: ago(60 * 18), link: '/debts' },
    { id: 'n-5', kind: 'LOW_STOCK', title: 'Vỏ rỗng sắp hết', message: 'Vỏ rỗng Gas lớn còn 3 vỏ, thấp hơn mức tối thiểu 10 vỏ.', createdAt: ago(60 * 30), readAt: ago(60 * 26), link: '/inventory' },
    { id: 'n-6', kind: 'DEBT_OVERDUE', title: 'Nợ quá hạn 10 ngày', message: 'Quán Cơm Bình Dân còn nợ 1.150.000đ, quá hạn thanh toán 10 ngày.', createdAt: ago(60 * 50), readAt: null, link: '/debts' },
  ]
}

let store = seed()
const LATENCY_MS = 250

export function resetNotificationMock(): void {
  store = seed()
}

function wait(signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(new DOMException('Aborted', 'AbortError'))
    const timer = setTimeout(resolve, LATENCY_MS)
    signal?.addEventListener('abort', () => {
      clearTimeout(timer)
      reject(new DOMException('Aborted', 'AbortError'))
    }, { once: true })
  })
}

export const notificationMockAdapter: NotificationService = {
  async list(signal) {
    await wait(signal)
    return store.map((item) => ({ ...item })).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  },
  async markRead(id) {
    await wait()
    const target = store.find((item) => item.id === id)
    if (!target) throw new ApiError({ status: 404, code: 'NOT_FOUND', message: 'Không tìm thấy thông báo.' })
    if (target.readAt === null) target.readAt = new Date().toISOString()
    return { ...target }
  },
  async markAllRead() {
    await wait()
    const now = new Date().toISOString()
    for (const item of store) if (item.readAt === null) item.readAt = now
  },
}
