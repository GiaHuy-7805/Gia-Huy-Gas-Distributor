import { ApiError } from '../../../shared/api/ApiError'
import { todayIsoDate } from '../../../shared/utils/date'
import { formatVnd } from '../../../shared/utils/format'
import { debtService } from '../../debts/services/debtService'
import type { ReceivableSummary } from '../../debts/types'
import { inventoryService } from '../../inventory/services/inventoryService'
import { stockStatus } from '../../inventory/utils/inventory'
import { getOrderStore } from '../../orders/mocks/orderStore'
import type { NotificationService } from '../services/notificationService'
import type { AppNotification } from '../types'

/**
 * THÔNG BÁO DẪN XUẤT (Task 06-D):
 * - Nợ ở 3 mốc: sắp đến hạn (trong `debtReminderDays` ngày, mặc định 3), đến hạn hôm nay, quá hạn.
 * - Tồn kho thấp / hết.
 * - Đánh dấu đã đọc riêng theo từng người dùng (`userId`).
 * - Deep-link trực tiếp tới `/customers?customer=<customerId>&tab=debts` (không còn rơi tham số qua `/debts`).
 */
const DAY_MS = 24 * 60 * 60 * 1000

const readByUser = new Map<string, Map<string, string>>()
let activeUserId = 'default'

export function setNotificationMockUser(userId: string | null): void {
  activeUserId = userId ?? 'default'
}

export function resetNotificationMock(): void {
  readByUser.clear()
  activeUserId = 'default'
}

function readMapOf(userId: string): Map<string, string> {
  let map = readByUser.get(userId)
  if (!map) {
    map = new Map()
    readByUser.set(userId, map)
  }
  return map
}

const abortError = () => new DOMException('Aborted', 'AbortError')

const daysBetween = (laterKey: string, earlierKey: string) => Math.round((Date.parse(laterKey) - Date.parse(earlierKey)) / DAY_MS)

function debtNotification(item: ReceivableSummary, kind: 'DEBT_UPCOMING' | 'DEBT_DUE' | 'DEBT_OVERDUE', today: string): AppNotification {
  const link = `/customers?customer=${encodeURIComponent(item.customerId)}&tab=debts`
  if (kind === 'DEBT_UPCOMING') {
    const left = Math.max(1, daysBetween(item.dueDate, today))
    return {
      id: `debt-upcoming:${item.id}`, kind, link, readAt: null,
      title: `Nợ sắp đến hạn (còn ${left} ngày)`,
      message: `${item.customerName} có khoản nợ ${formatVnd(item.remaining)} (${item.label}) sẽ đến hạn sau ${left} ngày.`,
      createdAt: `${today}T07:30:00+07:00`,
    }
  }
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
  const reminderDays = getOrderStore().config.debtReminderDays ?? 3
  const [reminders, openPage, overview] = await Promise.all([
    debtService.reminders(),
    debtService.list({ q: '', group: 'ALL', status: 'CHUA_DEN_HAN', dueFrom: null, dueTo: null, page: 1, pageSize: 200 }),
    inventoryService.getOverview(signal),
  ])
  if (signal?.aborted) throw abortError()

  const upcoming = openPage.items.filter((item) => {
    if (item.remaining <= 0) return false
    const left = daysBetween(item.dueDate, today)
    return left >= 1 && left <= reminderDays
  })

  const items: AppNotification[] = [
    ...reminders.overdue.map((item) => debtNotification(item, 'DEBT_OVERDUE', today)),
    ...reminders.dueToday.map((item) => debtNotification(item, 'DEBT_DUE', today)),
    ...upcoming.map((item) => debtNotification(item, 'DEBT_UPCOMING', today)),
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
  const reads = readMapOf(activeUserId)
  return items
    .map((item) => ({ ...item, readAt: reads.get(item.id) ?? null }))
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
    const reads = readMapOf(activeUserId)
    if (target.readAt === null) {
      const now = new Date().toISOString()
      reads.set(id, now)
      return { ...target, readAt: now }
    }
    return target
  },
  async markAllRead() {
    const now = new Date().toISOString()
    const reads = readMapOf(activeUserId)
    for (const item of await derive()) if (item.readAt === null) reads.set(item.id, now)
  },
}
