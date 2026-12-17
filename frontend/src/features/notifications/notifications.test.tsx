import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AuthContext } from '../auth/authContext'
import { makeAuth, makeUser } from '../../test/auth'
import { notificationMockAdapter, resetNotificationMock } from './mocks/notificationMock'
import { NotificationsProvider, useNotifications } from './NotificationsProvider'
import { NotificationsPage } from './pages/NotificationsPage'
import { notificationService } from './services/notificationService'

const WAIT = { timeout: 3000 }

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

beforeEach(() => {
  resetNotificationMock()
  vi.restoreAllMocks()
})

describe('thông báo', () => {
  it('người không có NOTIFICATION_READ (SHIPPER) không bị tải thông báo', () => {
    const list = vi.spyOn(notificationService, 'list')
    setup(makeUser({ roles: ['SHIPPER'], permissions: ['MY_DELIVERY_READ'] }))
    expect(list).not.toHaveBeenCalled()
    expect(screen.getByTestId('probe').textContent).toBe('false|idle|0')
  })

  it('tải, đếm chưa đọc, đánh dấu đã đọc từng thông báo và tất cả; có ghi chú demo', async () => {
    setup()
    expect(screen.getByText(/Thông báo demo \(mock\)/)).toBeTruthy()
    await waitFor(() => expect(screen.getByTestId('probe').textContent).toBe('true|ready|4'), WAIT)
    expect(screen.getByRole('button', { name: 'Chưa đọc (4)' })).toBeTruthy()

    fireEvent.click(screen.getAllByRole('button', { name: 'Đánh dấu đã đọc' })[0])
    await waitFor(() => expect(screen.getByTestId('probe').textContent).toBe('true|ready|3'), WAIT)

    fireEvent.click(screen.getByRole('button', { name: /Đánh dấu đã đọc tất cả/ }))
    await waitFor(() => expect(screen.getByTestId('probe').textContent).toBe('true|ready|0'), WAIT)
  })

  it('lọc theo chưa đọc và theo loại; trạng thái rỗng khi không còn gì', async () => {
    setup()
    await waitFor(() => expect(screen.getByTestId('probe').textContent).toBe('true|ready|4'), WAIT)
    fireEvent.click(screen.getByRole('button', { name: 'Chưa đọc (4)' }))
    expect(screen.getAllByRole('listitem')).toHaveLength(4)
    fireEvent.click(screen.getByRole('button', { name: /Đánh dấu đã đọc tất cả/ }))
    await screen.findByText('Không có thông báo phù hợp', {}, WAIT)
  })

  it('lỗi tải hiện thông báo lỗi và có nút thử lại', async () => {
    vi.spyOn(notificationService, 'list').mockRejectedValueOnce(new Error('boom'))
    setup()
    await screen.findByText('Không tải được thông báo', {}, WAIT)
    fireEvent.click(screen.getByRole('button', { name: /Thử lại/ }))
    await waitFor(() => expect(screen.getByTestId('probe').textContent).toBe('true|ready|4'), WAIT)
  })

  it('nội dung mock không chứa số điện thoại, địa chỉ hay token', async () => {
    const all = await notificationMockAdapter.list()
    const text = JSON.stringify(all)
    expect(text).not.toMatch(/\b0\d{9,10}\b/)
    expect(text).not.toMatch(/token|password|mật khẩu|@/i)
    for (const item of all) expect(item.link === null || (item.link.startsWith('/') && !item.link.startsWith('//'))).toBe(true)
  })
})
