import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it } from 'vitest'
import { AuthContext } from '../auth/authContext'
import { makeAuth, makeUser } from '../../test/auth'
import { resetStaffMock } from './mocks/staffMock'
import { UsersPage } from './pages/UsersPage'

const WAIT = { timeout: 3000 }

function renderPage(user: ReturnType<typeof makeUser>) {
  return render(
    <AuthContext.Provider value={makeAuth({ user })}>
      <MemoryRouter>
        <UsersPage />
      </MemoryRouter>
    </AuthContext.Provider>,
  )
}

beforeEach(() => resetStaffMock())

describe('UsersPage với phiên đăng nhập thật (không dùng ô xem thử)', () => {
  it('ADMIN (USER_WRITE): thấy danh sách, nút thêm và thao tác; dòng của chính mình bị chặn tự khóa', async () => {
    renderPage(makeUser({ id: 'demo-admin', roles: ['ADMIN'], permissions: ['USER_READ', 'USER_WRITE'] }))
    await screen.findByText('Lê Thị C', {}, WAIT)
    expect(screen.getByRole('button', { name: /Thêm nhân viên/ })).toBeTruthy()
    expect(screen.queryByText('Xem thử với tư cách')).toBeNull()
    const selfLock = screen.getAllByRole('button').find((button) => button.getAttribute('aria-label')?.startsWith('Khóa — Bạn không thể tự'))
    expect(selfLock).toBeTruthy()
    expect((selfLock as HTMLButtonElement).disabled).toBe(true)
  })

  it('MANAGER (chỉ USER_READ): xem được, không có nút thêm và không có cột thao tác', async () => {
    renderPage(makeUser({ id: 'demo-ltc', roles: ['MANAGER'], permissions: ['USER_READ'] }))
    await screen.findByText('Lê Thị C', {}, WAIT)
    expect(screen.queryByRole('button', { name: /Thêm nhân viên/ })).toBeNull()
    expect(screen.queryByText('Thao tác')).toBeNull()
    expect(screen.getByText(/chỉ có quyền xem/)).toBeTruthy()
  })

  it('không có USER_READ: không tải dữ liệu, báo không có quyền', async () => {
    renderPage(makeUser({ id: 'demo-ltc', roles: ['MANAGER'], permissions: ['ORDER_READ'] }))
    await waitFor(() => expect(screen.getByText('Bạn không có quyền xem trang này')).toBeTruthy(), WAIT)
    expect(screen.queryByText('Lê Thị C')).toBeNull()
  })

  it('chỉ còn tài khoản ADMIN/MANAGER; không có tài khoản STAFF/SHIPPER cũ và không có bộ chọn vai trò cũ', async () => {
    renderPage(makeUser({ id: 'demo-admin', roles: ['ADMIN'], permissions: ['USER_READ', 'USER_WRITE'] }))
    await screen.findByText('Lê Thị C', {}, WAIT)
    for (const gone of ['Nguyễn Văn A', 'Trần Văn B', 'Hoàng Thị E', 'Đỗ Văn F']) expect(screen.queryByText(gone)).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: /Thêm nhân viên/ }))
    await screen.findByRole('dialog')
    expect(screen.getAllByRole('radio')).toHaveLength(2)
    expect(screen.queryByText(/Nhân viên bán hàng|Nhân viên giao hàng/)).toBeNull()
  })
})
