import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { StrictMode } from 'react'
import { Link, MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '../../shared/api/ApiError'
import { LocationProbe } from '../../test/auth'
import { AuthProvider } from './AuthProvider'
import { RequireAuth } from './components/RequireAuth'
import { resetAuthMock } from './mocks/authMock'
import { ChangePasswordPage } from './pages/ChangePasswordPage'
import { LoginPage } from './pages/LoginPage'
import { authService } from './services/authService'
import { sessionStore } from './sessionStore'
import { useAuth } from './useAuth'

const WAIT = { timeout: 4000 }
const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } })
const location = () => screen.getByTestId('location').textContent

function Dashboard() {
  const { user } = useAuth()
  return (
    <>
      <p>TRANG-CHU {user?.username}</p>
      <Link to="/change-password">di-toi-doi-mat-khau</Link>
    </>
  )
}

function App({ initialPath = '/dashboard' }: { initialPath?: string }) {
  return (
    <AuthProvider>
      <MemoryRouter initialEntries={[initialPath]}>
        <LocationProbe />
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route element={<RequireAuth />}>
            <Route path="/change-password" element={<ChangePasswordPage />} />
            <Route path="/dashboard" element={<Dashboard />} />
          </Route>
        </Routes>
      </MemoryRouter>
    </AuthProvider>
  )
}

async function signIn(username: string, password: string) {
  type('Tên đăng nhập', username)
  type('Mật khẩu', password)
  fireEvent.click(screen.getByRole('button', { name: 'Đăng nhập' }))
}

beforeEach(() => {
  resetAuthMock()
  sessionStore.clear()
  vi.restoreAllMocks()
})

describe('đăng nhập + đổi mật khẩu bắt buộc (mock backend)', () => {
  it('đi đủ luồng: login → bị ép đổi mật khẩu → validate → đổi thành công → thay token', async () => {
    render(<App />)
    expect(location()).toBe('/login')

    // Sai mật khẩu: lỗi từ backend hiện ra, không vào được.
    await signIn('admin', 'sai-mat-khau')
    await screen.findByText('Tên đăng nhập hoặc mật khẩu không đúng', {}, WAIT)
    expect(location()).toBe('/login')

    await signIn('admin', 'Admin@123')
    await waitFor(() => expect(location()).toBe('/change-password'), WAIT)
    expect(screen.getByText(/cần đổi mật khẩu ở lần đăng nhập đầu/)).toBeTruthy()
    // Đang bị ép đổi: không có đường tắt về Dashboard.
    expect(screen.queryByRole('link', { name: 'Về Dashboard' })).toBeNull()
    const oldRefresh = sessionStore.getRefreshToken()
    const oldAccess = sessionStore.getAccessToken()
    expect(oldRefresh).toBeTruthy()

    // Validate phía giao diện, khớp DTO/service backend.
    fireEvent.click(screen.getByRole('button', { name: 'Đổi mật khẩu' }))
    expect(screen.getByText('Vui lòng nhập mật khẩu hiện tại')).toBeTruthy()
    expect(screen.getByText('Vui lòng nhập mật khẩu mới')).toBeTruthy()

    type('Mật khẩu hiện tại', 'Admin@123')
    type('Mật khẩu mới', 'short1')
    type('Nhập lại mật khẩu mới', 'short1')
    fireEvent.click(screen.getByRole('button', { name: 'Đổi mật khẩu' }))
    expect(screen.getByText('Mật khẩu mới từ 8 đến 100 ký tự')).toBeTruthy()

    type('Mật khẩu mới', 'abcdefgh')
    type('Nhập lại mật khẩu mới', 'abcdefgh')
    fireEvent.click(screen.getByRole('button', { name: 'Đổi mật khẩu' }))
    expect(screen.getByText('Mật khẩu mới phải gồm cả chữ và số')).toBeTruthy()

    type('Mật khẩu mới', 'Admin@123')
    type('Nhập lại mật khẩu mới', 'Admin@123')
    fireEvent.click(screen.getByRole('button', { name: 'Đổi mật khẩu' }))
    expect(screen.getByText('Mật khẩu mới phải khác mật khẩu hiện tại')).toBeTruthy()

    type('Mật khẩu mới', 'Matkhau2026')
    type('Nhập lại mật khẩu mới', 'Matkhau2027')
    fireEvent.click(screen.getByRole('button', { name: 'Đổi mật khẩu' }))
    expect(screen.getByText('Mật khẩu nhập lại không khớp')).toBeTruthy()

    // Backend từ chối: mật khẩu hiện tại sai (422 CURRENT_PASSWORD_WRONG) hiện ngay dưới ô.
    type('Mật khẩu hiện tại', 'Khong-dung1')
    type('Nhập lại mật khẩu mới', 'Matkhau2026')
    fireEvent.click(screen.getByRole('button', { name: 'Đổi mật khẩu' }))
    await screen.findByText('Mật khẩu hiện tại không đúng', {}, WAIT)
    expect(location()).toBe('/change-password')
    expect(sessionStore.getRefreshToken()).toBe(oldRefresh)

    // Thành công: vào Dashboard, token được thay bằng cặp mới, phiên cũ bị thu hồi.
    type('Mật khẩu hiện tại', 'Admin@123')
    fireEvent.click(screen.getByRole('button', { name: 'Đổi mật khẩu' }))
    await waitFor(() => expect(location()).toBe('/dashboard'), WAIT)
    expect(screen.getByText(/TRANG-CHU admin/)).toBeTruthy()
    expect(sessionStore.getRefreshToken()).not.toBe(oldRefresh)
    expect(sessionStore.getAccessToken()).not.toBe(oldAccess)
    await expect(authService.refresh(oldRefresh as string)).rejects.toMatchObject({ code: 'REFRESH_TOKEN_REUSED' })
  })

  it('đổi mật khẩu tự nguyện: không bị ép, báo thành công, thay token, có nút về Dashboard', async () => {
    render(<App initialPath="/login" />)
    await signIn('ltc', 'Demo@1234')
    await waitFor(() => expect(location()).toBe('/dashboard'), WAIT)
    const oldRefresh = sessionStore.getRefreshToken()

    fireEvent.click(screen.getByRole('link', { name: 'di-toi-doi-mat-khau' }))
    expect(location()).toBe('/change-password')
    expect(screen.queryByText(/cần đổi mật khẩu ở lần đăng nhập đầu/)).toBeNull()

    type('Mật khẩu hiện tại', 'Demo@1234')
    type('Mật khẩu mới', 'Moi2026abc')
    type('Nhập lại mật khẩu mới', 'Moi2026abc')
    fireEvent.click(screen.getByRole('button', { name: 'Đổi mật khẩu' }))

    await screen.findByText('Đã đổi mật khẩu', {}, WAIT)
    expect(screen.getByRole('status').textContent).toContain('thiết bị khác')
    expect(screen.getByRole('link', { name: /Về Dashboard/ }).getAttribute('href')).toBe('/dashboard')
    expect(sessionStore.getRefreshToken()).not.toBe(oldRefresh)
    // Mật khẩu mới có hiệu lực, mật khẩu cũ thì không.
    await expect(authService.login({ username: 'ltc', password: 'Moi2026abc' })).resolves.toBeTruthy()
    await expect(authService.login({ username: 'ltc', password: 'Demo@1234' })).rejects.toMatchObject({ code: 'INVALID_CREDENTIALS' })
  })

  it('tài khoản demo STAFF/SHIPPER cũ không còn đăng nhập được, không có phiên', async () => {
    render(<App />)
    await signIn('hte', 'Demo@1234')
    await screen.findByText('Tên đăng nhập hoặc mật khẩu không đúng', {}, WAIT)
    expect(sessionStore.getRefreshToken()).toBeNull()
  })
})

describe('khôi phục phiên khi tải trang', () => {
  async function loginAsManager() {
    const response = await authService.login({ username: 'ltc', password: 'Demo@1234' })
    sessionStore.setTokens(response)
    return response
  }

  it('có refresh token hợp lệ → vào thẳng, chỉ gọi refresh MỘT lần dù StrictMode mount hai lần', async () => {
    await loginAsManager()
    const refresh = vi.spyOn(authService, 'refresh')
    render(<StrictMode><App /></StrictMode>)
    await screen.findByText(/TRANG-CHU ltc/, {}, WAIT)
    expect(refresh).toHaveBeenCalledTimes(1)
  })

  it('refresh token bị từ chối → xóa phiên và về /login', async () => {
    sessionStore.setTokens({ accessToken: 'x', refreshToken: 'khong-ton-tai' })
    render(<App />)
    await waitFor(() => expect(location()).toBe('/login'), WAIT)
    expect(sessionStore.getRefreshToken()).toBeNull()
  })

  it('mất kết nối khi khôi phục → trang mất kết nối, GIỮ refresh token, thử lại được', async () => {
    const response = await loginAsManager()
    const network = new ApiError({ status: 0, code: 'NETWORK_ERROR', message: 'offline' })
    vi.spyOn(authService, 'refresh').mockRejectedValueOnce(network)
    render(<App />)
    await screen.findByText('Không kết nối được máy chủ', {}, WAIT)
    expect(sessionStore.getRefreshToken()).toBe(response.refreshToken)
    expect(location()).toBe('/dashboard')

    fireEvent.click(screen.getByRole('button', { name: /Thử lại/ }))
    await screen.findByText(/TRANG-CHU ltc/, {}, WAIT)
  })
})
