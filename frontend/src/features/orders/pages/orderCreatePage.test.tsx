import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { makeAuth, makeUser } from '../../../test/auth'
import { AuthContext } from '../../auth/authContext'
import { getOrderStore, resetOrderStore } from '../mocks/orderStore'
import { OrderCreatePage } from './OrderCreatePage'

const WAIT = { timeout: 4000 }
const PERMISSIONS = ['ORDER_READ', 'ORDER_WRITE', 'ORDER_CANCEL', 'PAYMENT_READ', 'PAYMENT_WRITE', 'INVOICE_READ', 'INVOICE_PRINT']

beforeAll(() => {
  globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} }
  Element.prototype.scrollIntoView ??= () => {}
  Element.prototype.hasPointerCapture ??= () => false
  Element.prototype.releasePointerCapture ??= () => {}
})
beforeEach(resetOrderStore)
afterEach(cleanup)

function renderPage() {
  const user = makeUser({ id: 'u-manager', roles: ['MANAGER'], permissions: PERMISSIONS })
  return render(
    <AuthContext.Provider value={makeAuth({ user })}>
      <MemoryRouter><OrderCreatePage /></MemoryRouter>
    </AuthContext.Provider>,
  )
}

describe('Tạo đơn mới: chỉ lập đơn nháp', () => {
  it('form không có V1–V4, hình thức thanh toán, ô thu tiền, duyệt hạn mức hay chọn người giao', async () => {
    const user = userEvent.setup()
    renderPage()
    await screen.findByRole('button', { name: 'Tạo đơn nháp' }, WAIT)
    await user.click(screen.getByLabelText(/Giao tận nơi/))
    const text = document.body.textContent ?? ''
    expect(text).not.toMatch(/V[1-4]\b|Tình huống vỏ|Hình thức thanh toán|Số tiền thu ngay|Duyệt vượt hạn mức|Người giao \*/)
    expect(screen.queryByLabelText(/Người giao/)).toBeNull()
    expect(screen.getByText('Tiền vỏ (nếu có)')).toBeTruthy()
  })

  it('chọn khách + hàng có vỏ → tạm tính gồm gas + tiền vỏ; tạo xong là đơn NHÁP với hóa đơn TẠM TÍNH, không ghi hoàn thành', async () => {
    const user = userEvent.setup()
    renderPage()
    await user.type(await screen.findByLabelText(/Tìm khách/i, undefined, WAIT), 'Hoa')
    await user.click(await screen.findByRole('option', { name: /Nguyễn Thị Hoa/ }, WAIT))
    await user.type(await screen.findByLabelText(/Tìm sản phẩm/i), 'Hòa Phát 12')
    await user.click(await screen.findByRole('option', { name: /Gas Hòa Phát 12kg/ }, WAIT))
    // 435.000đ gas + 250.000đ vỏ
    await waitFor(() => expect(screen.getAllByText('685.000đ').length).toBeGreaterThan(0), WAIT)
    await user.click(screen.getByRole('button', { name: 'Tạo đơn nháp' }))
    expect(await screen.findByText(/Đã tạo đơn nháp DH-/, {}, WAIT)).toBeTruthy()
    expect(screen.queryByText(/Đã hoàn thành đơn/)).toBeNull()
    const created = getOrderStore().orders.at(-1)!
    expect(created.status).toBe('NHAP')
    expect(created.invoice).toBeNull()
    expect(created.paidAmount).toBe(0)

    await user.click(screen.getByRole('button', { name: /Xem hóa đơn tạm tính/ }))
    const dialog = await screen.findByRole('dialog', {}, WAIT)
    const sheet = await within(dialog).findByTestId('provisional-invoice', {}, WAIT)
    expect(within(sheet).getAllByText('TẠM TÍNH').length).toBeGreaterThan(0)
    expect(within(sheet).getByText(/Tiền vỏ \(nếu có\)/)).toBeTruthy()
    expect(sheet.textContent).toMatch(/Chưa có số hóa đơn chính thức/)
  })
})
