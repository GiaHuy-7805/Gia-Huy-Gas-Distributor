import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AuthContext } from '../auth/authContext'
import { makeAuth, makeUser } from '../../test/auth'
import { todayIsoDate } from '../../shared/utils/date'
import { debtService } from '../debts/services/debtService'
import { inventoryService } from '../inventory/services/inventoryService'
import { stockStatus } from '../inventory/utils/inventory'
import { createDraftOrder } from '../orders/mocks/draftOrder'
import { getOrderStore, resetOrderStore } from '../orders/mocks/orderStore'
import { mockOrderService } from '../orders/services/mockOrderService'
import { notificationMockAdapter, resetNotificationMock } from './mocks/notificationMock'
import { NotificationsProvider, useNotifications } from './NotificationsProvider'
import { NotificationsPage } from './pages/NotificationsPage'
import { notificationService } from './services/notificationService'

const WAIT = { timeout: 5000 }

function Probe() {
  const { enabled, unreadCount, status } = useNotifications()
  return <p data-testid="probe">{`${enabled}|${status}|${unreadCount}`}</p>
}

function setup(user = makeUser({ permissions: ['NOTIFICATION_READ'] })) {
  return render(
    <AuthContext.Provider value={makeAuth({ user })}>
      <MemoryRouter>
        <NotificationsProvider>
          <Probe />
          <NotificationsPage />
        </NotificationsProvider>
      </MemoryRouter>
    </AuthContext.Provider>,
  )
}

/** Số thông báo mong đợi, tính độc lập từ nguồn: nhắc nợ 3 mốc (quá hạn, hôm nay, sắp đến hạn) + tồn thấp của trang Kho. */
async function expectedCount(): Promise<number> {
  const today = todayIsoDate()
  const reminderDays = getOrderStore().config.debtReminderDays ?? 3
  const [reminders, openPage, overview] = await Promise.all([
    debtService.reminders(),
    debtService.list({ q: '', group: 'ALL', status: 'CHUA_DEN_HAN', dueFrom: null, dueTo: null, page: 1, pageSize: 200 }),
    inventoryService.getOverview(),
  ])
  const upcoming = openPage.items.filter((item) => {
    const left = Math.round((Date.parse(item.dueDate) - Date.parse(today)) / (24 * 60 * 60 * 1000))
    return item.remaining > 0 && left >= 1 && left <= reminderDays
  }).length
  const lowStock = overview.items.filter((item) => item.minStock > 0 && stockStatus(item) !== 'OK').length
  return reminders.overdue.length + reminders.dueToday.length + upcoming + lowStock
}

/** Đơn của khách quán thiếu tiền, được TẠO từ `daysAgo` ngày trước (hạn nợ tính từ ngày tạo đơn; đặt lại ngày trực tiếp ở kho chuẩn). */
async function overdueOrder(daysAgo: number) {
  const store = getOrderStore()
  const draft = createDraftOrder(store, { customerId: 'c-quan-sau', lines: [{ productId: 'p-gas12-hp', quantity: 2 }] })
  await mockOrderService.confirmPayment(draft.id, { amount: 300_000 }, { id: 'u-manager', roles: ['MANAGER'] })
  const index = store.orders.findIndex((order) => order.id === draft.id)
  const past = new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000).toISOString()
  store.orders[index] = { ...store.orders[index]!, createdAt: past }
  return store.orders[index]!
}

beforeEach(() => {
  resetNotificationMock()
  resetOrderStore()
  vi.restoreAllMocks()
})

describe('thông báo', () => {
  it('người không có NOTIFICATION_READ không bị tải thông báo', () => {
    const list = vi.spyOn(notificationService, 'list')
    setup(makeUser({ roles: ['MANAGER'], permissions: [] }))
    expect(list).not.toHaveBeenCalled()
    expect(screen.getByTestId('probe').textContent).toBe('false|idle|0')
  })

  it('tải, đếm chưa đọc, đánh dấu đã đọc từng thông báo và tất cả, không có ghi chú demo', async () => {
    await overdueOrder(30) // dữ liệu mẫu chỉ có ít thông báo; thêm một khoản nợ quá hạn để có nhiều hơn một
    const total = await expectedCount()
    expect(total).toBeGreaterThan(1)
    setup()
    expect(screen.queryByText(/Thông báo demo/)).toBeNull()
    await waitFor(() => expect(screen.getByTestId('probe').textContent).toBe(`true|ready|${total}`), WAIT)
    expect(screen.getByRole('button', { name: `Chưa đọc (${total})` })).toBeTruthy()

    fireEvent.click(screen.getAllByRole('button', { name: 'Đánh dấu đã đọc' })[0]!)
    await waitFor(() => expect(screen.getByTestId('probe').textContent).toBe(`true|ready|${total - 1}`), WAIT)

    fireEvent.click(screen.getByRole('button', { name: /Đánh dấu đã đọc tất cả/ }))
    await waitFor(() => expect(screen.getByTestId('probe').textContent).toBe('true|ready|0'), WAIT)
  })

  it('lọc theo chưa đọc; trạng thái rỗng khi không còn gì', async () => {
    await overdueOrder(30)
    const total = await expectedCount()
    setup()
    await waitFor(() => expect(screen.getByTestId('probe').textContent).toBe(`true|ready|${total}`), WAIT)
    fireEvent.click(screen.getByRole('button', { name: `Chưa đọc (${total})` }))
    expect(screen.getAllByRole('listitem')).toHaveLength(total)
    fireEvent.click(screen.getByRole('button', { name: /Đánh dấu đã đọc tất cả/ }))
    await screen.findByText('Không có thông báo phù hợp', {}, WAIT)
  })

  it('lỗi tải hiện thông báo lỗi và có nút thử lại', async () => {
    const total = await expectedCount()
    vi.spyOn(notificationService, 'list').mockRejectedValueOnce(new Error('boom'))
    setup()
    await screen.findByText('Không tải được thông báo', {}, WAIT)
    fireEvent.click(screen.getByRole('button', { name: /Thử lại/ }))
    await waitFor(() => expect(screen.getByTestId('probe').textContent).toBe(`true|ready|${total}`), WAIT)
  })

  it('nội dung không chứa số điện thoại, địa chỉ hay token; liên kết là đường dẫn nội bộ', async () => {
    const all = await notificationMockAdapter.list()
    const text = JSON.stringify(all)
    expect(text).not.toMatch(/\b0\d{9,10}\b/)
    expect(text).not.toMatch(/token|password|mật khẩu|@/i)
    for (const item of all) expect(item.link === null || (item.link.startsWith('/') && !item.link.startsWith('//'))).toBe(true)
  })
})

describe('thông báo dẫn xuất từ cùng nguồn dữ liệu', () => {
  it('đơn nợ quá hạn sinh đúng một thông báo nợ quá hạn; thu đủ thì thông báo biến mất; chạy lại không trùng', async () => {
    const before = await notificationMockAdapter.list()
    const order = await overdueOrder(30) // hạn 15 ngày của khách => quá hạn 15 ngày
    const first = await notificationMockAdapter.list()
    const second = await notificationMockAdapter.list()
    expect(second.map((item) => item.id)).toEqual(first.map((item) => item.id))
    expect(new Set(first.map((item) => item.id)).size).toBe(first.length)
    const added = first.filter((item) => !before.some((old) => old.id === item.id))
    expect(added).toHaveLength(1)
    expect(added[0]).toMatchObject({ id: `debt-overdue:no-o:${order.id}`, kind: 'DEBT_OVERDUE', title: 'Nợ quá hạn 15 ngày' })
    expect(added[0]!.message).toContain('Quán Cơm Bà Sáu')
    expect(added[0]!.message).toContain('1.010.000')

    const receivable = (await debtService.list({ q: order.code, group: 'ALL', status: 'ALL', dueFrom: null, dueTo: null, page: 1, pageSize: 10 })).items[0]!
    await debtService.recordPayment(receivable.id, { amount: 1_010_000, methodCode: 'TIEN_MAT', paidAt: todayIsoDate(), note: '', idempotencyKey: 'n1' }, 'u-manager')
    expect((await notificationMockAdapter.list()).some((item) => item.id.includes(order.id))).toBe(false)
  })

  it('đơn nháp chưa xác nhận tiền không sinh thông báo nợ', async () => {
    const before = await notificationMockAdapter.list()
    createDraftOrder(getOrderStore(), { customerId: 'c-quan-sau', lines: [{ productId: 'p-gas12-hp', quantity: 2 }] })
    expect((await notificationMockAdapter.list()).map((item) => item.id)).toEqual(before.map((item) => item.id))
  })

  it('trạng thái đã đọc được giữ khi danh sách dẫn xuất lại, và đánh dấu thông báo không tồn tại báo 404', async () => {
    const [first] = await notificationMockAdapter.list()
    await notificationMockAdapter.markRead(first!.id)
    const again = await notificationMockAdapter.list()
    expect(again.find((item) => item.id === first!.id)?.readAt).not.toBeNull()
    await expect(notificationMockAdapter.markRead('khong-co')).rejects.toMatchObject({ status: 404 })
    await notificationMockAdapter.markAllRead()
    expect((await notificationMockAdapter.list()).every((item) => item.readAt !== null)).toBe(true)
  })

  it('tồn thấp lấy từ trang Kho', async () => {
    const overview = await inventoryService.getOverview()
    const low = overview.items.filter((item) => item.minStock > 0 && stockStatus(item) !== 'OK')
    const stock = (await notificationMockAdapter.list()).filter((item) => item.kind === 'LOW_STOCK')
    expect(stock.map((item) => item.id).sort()).toEqual(low.map((item) => `low-stock:${item.productId}`).sort())
  })
})
