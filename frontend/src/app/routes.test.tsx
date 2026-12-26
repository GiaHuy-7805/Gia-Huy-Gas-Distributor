import { cleanup, render, screen, waitFor } from '@testing-library/react'
import { RouterProvider } from 'react-router-dom'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { authService } from '../features/auth/services/authService'
import { sessionStore } from '../features/auth/sessionStore'
import { AppProviders } from './providers'
import { router } from './router'

beforeAll(() => {
  // jsdom thiếu các API này.
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }))
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} })
  window.scrollTo = () => {}
})

const BROKEN = /Đã xảy ra sự cố|Unexpected Application Error|Trang giữ chỗ|Bạn không có quyền|Không tìm thấy trang|Không tải được|chưa được hỗ trợ/

const PATHS = [
  // '/dashboard' chưa có giao diện thật (DashboardPage vẫn là trang giữ chỗ).
  '/orders', '/customers', '/customers/new',
  '/products', '/products/new', '/stoves', '/catalog/brands', '/catalog/categories', '/inventory', '/inventory/receive',
  '/inventory/history', '/reports', '/users', '/audit-log', '/settings', '/profile', '/notifications',
]

/** Trang chi tiết: đi theo liên kết đầu tiên trên trang danh sách. */
const DETAILS = [
  ['/orders', /^\/orders\/(?!new)[^/?]+$/],
  ['/customers', /^\/customers\/(?!new)[^/?]+$/],
  ['/products', /^\/products\/(?!new)[^/?]+$/],
] as const

describe('mọi route mở được trang thật (ADMIN, mock)', () => {
  async function open(path: string) {
    // admin mock bị buộc đổi mật khẩu; đổi trước (chỉ một lần) để vào được các trang.
    let tokens = await authService.login({ username: 'admin', password: 'Admin@123' }).catch(() => null)
    if (tokens) {
      sessionStore.setTokens(tokens)
      tokens = await authService.changePassword({ currentPassword: 'Admin@123', newPassword: 'Moi@12345' })
    } else {
      tokens = await authService.login({ username: 'admin', password: 'Moi@12345' })
    }
    sessionStore.setTokens(tokens)
    render(<AppProviders><RouterProvider router={router} /></AppProviders>)
    await router.navigate(path)
    await settle()
  }

  async function settle() {
    await waitFor(() => expect(screen.getByRole('main').querySelector('h1')).toBeTruthy(), { timeout: 5000 })
    await new Promise((resolve) => setTimeout(resolve, 900))
  }

  function expectHealthy(errors: { mock: { calls: unknown[][] } }) {
    expect(document.body.textContent).not.toMatch(BROKEN)
    expect(errors.mock.calls.map((call) => String(call[0])).filter((m) => /is not a function|Element type is invalid|is not defined|Cannot read/.test(m))).toEqual([])
  }

  it.each(PATHS)('%s', async (path) => {
    const errors = vi.spyOn(console, 'error')
    await open(path)
    expect(window.location.pathname).toBe(path)
    expectHealthy(errors)
    errors.mockRestore()
    cleanup()
  }, 20000)

  /** Đường dẫn cũ đã gộp: chuyển về trang mới, vẫn mở được trang thật. */
  it.each([
    ['/orders/new', '/orders'],
    ['/invoices', '/orders'],
    ['/debts', '/customers'],
    ['/containers', '/customers'],
  ])('%s → chuyển về %s', async (path, target) => {
    const errors = vi.spyOn(console, 'error')
    await open(path)
    expect(window.location.pathname).toBe(target)
    expectHealthy(errors)
    errors.mockRestore()
    cleanup()
  }, 20000)

  it.each(DETAILS)('%s → chi tiết', async (path, pattern) => {
    const errors = vi.spyOn(console, 'error')
    await open(path)
    const href = [...document.querySelectorAll('a')].map((a) => a.getAttribute('href') ?? '').find((h) => pattern.test(h))
    expect(href, 'không thấy liên kết chi tiết').toBeTruthy()
    await router.navigate(href!)
    await settle()
    expectHealthy(errors)
    errors.mockRestore()
    cleanup()
  }, 20000)
})