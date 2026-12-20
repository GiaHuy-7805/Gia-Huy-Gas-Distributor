import { ApiError } from '../../../shared/api/ApiError'
import { todayIsoDate } from '../../../shared/utils/date'
import { formatVnd } from '../../../shared/utils/format'
import { debtService } from '../../debts/services/debtService'
import type { ReceivableSummary } from '../../debts/types'
import { inventoryService } from '../../inventory/services/inventoryService'
import { stockStatus } from '../../inventory/utils/inventory'
import type { NotificationService } from '../services/notificationService'
import type { AppNotification } from '../types'

/**
 * THÔNG BÁO DEMO, KHÔNG CÓ KHO THÔNG BÁO RIÊNG: mỗi lần đọc, danh sách được dẫn xuất lại từ cùng nguồn với các trang liên quan:
 *  - nợ đến hạn / quá hạn: khoản nợ của trang Công nợ (dẫn xuất từ đơn hàng), qua `debtService.reminders()`;
 *  - tồn thấp / hết: tồn của trang Kho, qua `inventoryService.getOverview()`.
 * Mã thông báo xác định theo nguồn (loại + khoản nợ / sản phẩm) nên chạy lại không sinh thông báo trùng; chỉ trạng thái đã đọc
 * được nhớ trong bộ nhớ (mất khi tải lại trang). Nội dung chỉ gồm tên khách/mặt hàng và số tiền cần để hành động,
 * không có số điện thoại, địa chỉ, token. Thông báo dành cho ADMIN, MANAGER; người giao hàng không có tài khoản nên không có phạm vi riêng.
 */
const DAY_MS = 24 * 60 * 60 * 1000

const readAtById = new Map<string, string>()

export function resetNotificationMock(): void {
  readAtById.clear()
}

const abortError = () => new DOMException('Aborted', 'AbortError')

const daysBetween = (laterKey: string, earlierKey: string) => Math.round((Date.parse(laterKey) - Date.parse(earlierKey)) / DAY_MS)

function debtNotification(item: ReceivableSummary, kind: 'DEBT_DUE' | 'DEBT_OVERDUE', today: string): AppNotification {
  const link = `/debts?id=${encodeURIComponent(item.id)}`
  if (kind === 'DEBT_DUE') {
    return {
      id: `debt-due:${item.id}`, kind, link, readAt: null,
      title: 'Nợ đến hạn hôm nay',
      message: `${item.customerName} có khoản nợ ${formatVnd(item.remaining)} (${item.label}) đến hạn hôm nay.`,
      createdAt: `${item.dueDate}T08:00:00+07:00`,
    }
  }
  const late = Math.max(1, daysBetween(today, item.dueDate))
  return {
    id: `debt-overdue:${item.id}`, kind, link, readAt: null,
    title: `Nợ quá hạn ${late} ngày`,
    message: `${item.customerName} còn nợ ${formatVnd(item.remaining)} (${item.label}), quá hạn thanh toán ${late} ngày.`,
    createdAt: `${item.dueDate}T08:00:00+07:00`,
  }
}

async function derive(signal?: AbortSignal): Promise<AppNotification[]> {
  const today = todayIsoDate()
  const [reminders, overview] = await Promise.all([debtService.reminders(), inventoryService.getOverview(signal)])
  if (signal?.aborted) throw abortError()

  const items: AppNotification[] = [
    ...reminders.overdue.map((item) => debtNotification(item, 'DEBT_OVERDUE', today)),
    ...reminders.dueToday.map((item) => debtNotification(item, 'DEBT_DUE', today)),
  ]
  const startOfToday = `${today}T07:00:00+07:00`
  for (const product of overview.items) {
    const status = stockStatus(product)
    if (status === 'OK' || product.minStock <= 0) continue
    const label = `${product.name} · ${product.brand}`
    items.push({
      id: `low-stock:${product.productId}`, kind: 'LOW_STOCK', link: '/inventory', readAt: null, createdAt: startOfToday,
      title: status === 'OUT' ? `${product.name} đã hết hàng` : `${product.name} dưới mức tồn tối thiểu`,
      message: status === 'OUT'
        ? `${label} đã hết, mức tối thiểu ${product.minStock} ${product.unit}. Cân nhắc nhập thêm.`
        : `${label} còn ${product.fullQuantity} ${product.unit}, thấp hơn mức tối thiểu ${product.minStock} ${product.unit}. Cân nhắc nhập thêm.`,
    })
  }
  return items
    .map((item) => ({ ...item, readAt: readAtById.get(item.id) ?? null }))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || a.id.localeCompare(b.id))
}

export const notificationMockAdapter: NotificationService = {
  async list(signal) {
    if (signal?.aborted) throw abortError()
    return derive(signal)
  },
  async markRead(id) {
    const target = (await derive()).find((item) => item.id === id)
    if (!target) throw new ApiError({ status: 404, code: 'NOT_FOUND', message: 'Không tìm thấy thông báo.' })
    if (target.readAt === null) {
      const now = new Date().toISOString()
      readAtById.set(id, now)
      return { ...target, readAt: now }
    }
    return target
  },
  async markAllRead() {
    const now = new Date().toISOString()
    for (const item of await derive()) if (item.readAt === null) readAtById.set(item.id, now)
  },
}
