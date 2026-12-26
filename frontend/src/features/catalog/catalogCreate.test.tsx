// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { NotificationProvider } from '../../shared/components/NotificationProvider'
import { ToastHost } from '../../shared/components/ToastHost'
import { makeAuth, makeUser } from '../../test/auth'
import { AuthContext } from '../auth/authContext'
import { BrandsPage } from './pages/BrandsPage'
import { CatalogPage } from './pages/CatalogPage'
import { CategoriesPage } from './pages/CategoriesPage'
import { categoryService } from './services/catalogService'

beforeAll(() => {
  globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} }
  Element.prototype.scrollIntoView ??= () => {}
  Element.prototype.hasPointerCapture ??= () => false
  Element.prototype.releasePointerCapture ??= () => {}
})
afterEach(cleanup)

const wait = { timeout: 3000 }
const permissionsByRole = {
  ADMIN: ['CATALOG_READ', 'CATEGORY_WRITE', 'BRAND_WRITE', 'BRAND_DELETE'],
  MANAGER: ['CATALOG_READ', 'BRAND_WRITE'],
}

function renderCatalog(role: 'ADMIN' | 'MANAGER', entry = '/catalog/brands') {
  const router = createMemoryRouter(
    [{ path: '/catalog', element: <CatalogPage />, children: [{ path: 'brands', element: <BrandsPage /> }, { path: 'categories', element: <CategoriesPage /> }] }],
    { initialEntries: [entry] },
  )
  render(
    <AuthContext.Provider value={makeAuth({ user: makeUser({ roles: [role], permissions: permissionsByRole[role] }) })}>
      <ToastHost><NotificationProvider><RouterProvider router={router} /></NotificationProvider></ToastHost>
    </AuthContext.Provider>,
  )
  return router
}

const openMenu = async (user: ReturnType<typeof userEvent.setup>) => user.click(screen.getByRole('button', { name: 'Tạo thêm' }))

describe('Thương hiệu & Loại hàng · nút Tạo thêm', () => {
  it('MANAGER chỉ thấy lựa chọn Thương hiệu', async () => {
    const user = userEvent.setup()
    renderCatalog('MANAGER')
    await openMenu(user)
    expect(screen.queryByRole('button', { name: 'Loại hàng' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Thương hiệu' })).toBeTruthy()
  })

  it('MANAGER chỉ xem loại hàng: thấy cột Kho, không có nút sửa hay xóa', async () => {
    renderCatalog('MANAGER', '/catalog/categories')
    await screen.findByText('Gas lớn', {}, wait)
    expect(screen.getAllByText('Kho Gas').length).toBeGreaterThanOrEqual(2)
    expect(screen.queryByRole('button', { name: /^(Sửa|Xóa) / })).toBeNull()
  })

  it('ADMIN tạo loại hàng: bắt buộc chọn kho, tạo xong chuyển sang tab Loại hàng', async () => {
    const user = userEvent.setup()
    const router = renderCatalog('ADMIN')
    await openMenu(user)
    await user.click(screen.getByRole('button', { name: 'Loại hàng' }))
    const dialog = await screen.findByRole('dialog')
    await user.type(within(dialog).getByLabelText(/^Mã/), 'GAO_NEP')
    await user.type(within(dialog).getByLabelText(/^Tên loại hàng/), 'Gạo nếp')
    await user.click(within(dialog).getByRole('button', { name: 'Thêm loại hàng' }))
    expect(within(dialog).getByText('Chọn kho.')).toBeTruthy()
    await user.click(within(dialog).getByRole('combobox', { name: /^Kho/ }))
    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual(['Kho Gas', 'Kho Gạo', 'Kho Nước'])
    await user.click(screen.getByRole('option', { name: 'Kho Gạo' }))
    await user.click(within(dialog).getByRole('button', { name: 'Thêm loại hàng' }))
    const cell = await screen.findByText('Gạo nếp', { selector: 'td' }, wait)
    expect(router.state.location.pathname).toBe('/catalog/categories')
    expect(within(cell.closest('tr')!).getByText('Kho Gạo')).toBeTruthy()
  }, 15_000)

  it('kho đã gắn không đổi được, kể cả gọi thẳng service', async () => {
    const input = { code: 'GAS_LON', name: 'Gas lớn', description: '', status: 'ACTIVE' as const }
    await expect(categoryService.update('cat-1', { ...input, warehouse: 'KHO_NUOC' })).rejects.toMatchObject({ code: 'WAREHOUSE_LOCKED' })
    await expect(categoryService.update('cat-1', input)).resolves.toMatchObject({ warehouse: 'KHO_GAS' })
    await expect(categoryService.create({ ...input, code: 'MOI', name: 'Mới' })).rejects.toMatchObject({ fieldErrors: { warehouse: 'Chọn kho.' } })
  })
})
