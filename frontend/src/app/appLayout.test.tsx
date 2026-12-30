import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { sessionStore } from '../features/auth/sessionStore'
import App from './App'

const WAIT = { timeout: 4000 }

beforeAll(() => {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query.includes('min-width: 768px'),
    media: query,
    onchange: null,
    addListener() {},
    removeListener() {},
    addEventListener() {},
    removeEventListener() {},
    dispatchEvent() { return false },
  }))
})

describe('AppLayout trên router thật', () => {
  it('đăng nhập → khung chính, menu theo vai trò → đăng xuất', async () => {
    render(<App />)
    await screen.findByRole('heading', { name: 'Đăng nhập' }, WAIT)
    fireEvent.change(screen.getByLabelText('Tên đăng nhập'), { target: { value: 'ltc' } })
    fireEvent.change(screen.getByLabelText('Mật khẩu'), { target: { value: 'Demo@1234' } })
    fireEvent.click(screen.getByRole('button', { name: 'Đăng nhập' }))

    const menu = await screen.findByRole('navigation', { name: 'Menu chính' }, WAIT)
    expect(within(menu).getByRole('link', { name: /Báo cáo/ })).toBeTruthy()
    expect(within(menu).getByRole('link', { name: /Người dùng/ })).toBeTruthy()
    expect(within(menu).queryByRole('link', { name: /Nhật ký/ })).toBeNull()
    expect(screen.queryByText(/Khung xem trước tạm/)).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: /Menu tài khoản/ }))
    fireEvent.click(await screen.findByRole('menuitem', { name: /Đăng xuất/ }, WAIT))
    await screen.findByRole('heading', { name: 'Đăng nhập' }, WAIT)
    await waitFor(() => expect(window.location.pathname).toBe('/login'))
    expect(sessionStore.getRefreshToken()).toBeNull()
  }, 15000)
})
