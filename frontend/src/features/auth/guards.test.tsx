import { screen } from '@testing-library/react'
import { Route } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { ForbiddenPage } from '../errors/pages/ForbiddenPage'
import { LocationProbe, makeAuth, makeUser, renderRoutes } from '../../test/auth'
import { RequireAccess } from './components/RequireAccess'
import { RequireAuth } from './components/RequireAuth'
import { ROUTE_PATHS } from '../../shared/config/paths'

/** Cây route rút gọn giống router thật: RequireAuth → RequireAccess → trang. */
const routes = (
  <>
    <Route path="/login" element={<p>TRANG-DANG-NHAP</p>} />
    <Route path="/403" element={<ForbiddenPage />} />
    <Route element={<RequireAuth />}>
      <Route path="/change-password" element={<p>TRANG-DOI-MAT-KHAU</p>} />
      <Route path="/dashboard" element={<p>TRANG-CHU</p>} />
      <Route element={<RequireAccess roles={['ADMIN', 'MANAGER']} permissions={['USER_READ']} />}>
        <Route path="/users" element={<p>TRANG-NGUOI-DUNG</p>} />
      </Route>
      <Route element={<RequireAccess permissions={['NOTIFICATION_READ']} />}>
        <Route path="/notifications" element={<p>TRANG-THONG-BAO</p>} />
      </Route>
    </Route>
  </>
)

const location = () => screen.getByTestId('location').textContent

describe('RequireAuth', () => {
  it('chưa đăng nhập → về /login', () => {
    renderRoutes(makeAuth(), '/dashboard', routes)
    expect(location()).toBe('/login')
    expect(screen.getByText('TRANG-DANG-NHAP')).toBeTruthy()
  })

  it('đang khôi phục phiên → màn hình chờ, chưa đẩy về /login', () => {
    renderRoutes(makeAuth({ status: 'initializing' }), '/dashboard', routes)
    expect(location()).toBe('/dashboard')
    expect(screen.getByRole('status').textContent).toContain('Đang khôi phục phiên')
  })

  it('khôi phục thất bại vì mất kết nối → trang mất kết nối có nút thử lại', () => {
    let retried = 0
    renderRoutes(makeAuth({ status: 'unavailable', retryRestore: () => { retried += 1 } }), '/dashboard', routes)
    expect(screen.getByText('Không kết nối được máy chủ')).toBeTruthy()
    screen.getByRole('button', { name: /Thử lại/ }).click()
    expect(retried).toBe(1)
  })

  it('mustChangePassword=true → mọi trang khác bị đưa về /change-password', () => {
    const auth = makeAuth({ user: makeUser({ mustChangePassword: true }) })
    renderRoutes(auth, '/dashboard', routes)
    expect(location()).toBe('/change-password')
    expect(screen.getByText('TRANG-DOI-MAT-KHAU')).toBeTruthy()
  })

  it('mustChangePassword=true → cũng không vào được trang có quyền', () => {
    const auth = makeAuth({ user: makeUser({ mustChangePassword: true, roles: ['ADMIN'], permissions: ['USER_READ'] }) })
    renderRoutes(auth, '/users', routes)
    expect(location()).toBe('/change-password')
  })

  it('đã đổi mật khẩu xong thì vào được trang bình thường', () => {
    renderRoutes(makeAuth({ user: makeUser() }), '/dashboard', routes)
    expect(screen.getByText('TRANG-CHU')).toBeTruthy()
  })
})

describe('RequireAccess', () => {
  it('đúng vai trò và đúng quyền → vào được', () => {
    renderRoutes(makeAuth({ user: makeUser({ roles: ['MANAGER'], permissions: ['USER_READ'] }) }), '/users', routes)
    expect(screen.getByText('TRANG-NGUOI-DUNG')).toBeTruthy()
  })

  it('sai vai trò (kể cả vai trò cũ STAFF) → 403, không phải 404', () => {
    renderRoutes(makeAuth({ user: makeUser({ roles: ['STAFF'], permissions: ['USER_READ'] }) }), '/users', routes)
    expect(screen.getByText('Bạn không có quyền truy cập')).toBeTruthy()
    expect(screen.queryByText('Không tìm thấy trang')).toBeNull()
    expect(screen.queryByText('TRANG-NGUOI-DUNG')).toBeNull()
  })

  it('đúng vai trò nhưng thiếu quyền → 403', () => {
    renderRoutes(makeAuth({ user: makeUser({ roles: ['ADMIN'], permissions: ['REPORT_READ'] }) }), '/users', routes)
    expect(screen.getByText('Bạn không có quyền truy cập')).toBeTruthy()
  })

  it('phiên mang mã SHIPPER cũ (chỉ MY_DELIVERY_READ) → 403 ở trang thông báo', () => {
    renderRoutes(makeAuth({ user: makeUser({ roles: ['SHIPPER'], permissions: ['MY_DELIVERY_READ'] }) }), '/notifications', routes)
    expect(screen.getByText('Bạn không có quyền truy cập')).toBeTruthy()
  })

  it('trang 403 có nút về Dashboard', () => {
    renderRoutes(makeAuth({ user: makeUser() }), '/403', routes)
    const link = screen.getByRole('link', { name: /Về Dashboard/ })
    expect(link.getAttribute('href')).toBe(ROUTE_PATHS.dashboard)
  })
})

describe('LocationProbe', () => {
  it('có mặt để các test chuyển hướng dùng', () => {
    renderRoutes(makeAuth(), '/login', <Route path="/login" element={<LocationProbe />} />)
    expect(screen.getAllByTestId('location').length).toBeGreaterThan(0)
  })
})
