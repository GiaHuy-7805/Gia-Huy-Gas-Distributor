// @vitest-environment jsdom
import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { ToastHost } from '../../shared/components/ToastHost'
import { makeAuth, makeUser } from '../../test/auth'
import { AuthContext } from '../auth/authContext'
import { debtService } from '../debts/services/debtService'
import { getOrderStore, resetOrderStore } from '../orders/mocks/orderStore'
import { CustomerListPage } from './pages/CustomerListPage'
import { customerService } from './services/customerService'

beforeAll(() => {
  globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} }
  Element.prototype.scrollIntoView ??= () => {}
  Element.prototype.hasPointerCapture ??= () => false
  Element.prototype.releasePointerCapture ??= () => {}
})
beforeEach(resetOrderStore)
afterEach(cleanup)

const wait = { timeout: 4000 }
const admin = makeUser({
  id: 'u-admin',
  roles: ['ADMIN'],
  permissions: ['CUSTOMER_READ', 'CUSTOMER_WRITE', 'PAYMENT_READ', 'PAYMENT_WRITE', 'SHELL_READ', 'ORDER_READ'],
})

function renderPage(entry = '/customers') {
  const router = createMemoryRouter(
    [
      { path: '/customers', element: <CustomerListPage /> },
      { path: '*', element: <p>Trang khác</p> },
    ],
    { initialEntries: [entry] },
  )
  render(
    <AuthContext.Provider value={makeAuth({ user: admin })}>
      <ToastHost><RouterProvider router={router} /></ToastHost>
    </AuthContext.Provider>,
  )
  return router
}

const allCustomers = async () =>
  (await customerService.list({ q: '', group: 'ALL', status: 'ALL', hasDebt: false, overdue: false, borrowingShell: false, page: 1, pageSize: 100 })).items

const search = (router: ReturnType<typeof renderPage>) => new URLSearchParams(router.state.location.search)

/** Gán cho một đơn hoàn thành của khách QUAN khoản mượn 2 vỏ (dữ liệu thử). */
function borrowShells() {
  const order = getOrderStore().orders.find((item) => item.customer.group === 'QUAN' && item.status !== 'HUY' && item.lines.some((line) => line.shell))!
  order.shell = {
    status: 'MUON_VO', quantity: 2, borrowedQuantity: 2, returnedQuantity: 0, confirmedAt: '2026-12-01T03:00:00.000Z', confirmedBy: null, buybacks: [],
    allocations: [{ size: 'NHO', buy: 0, exchange: 0, borrow: 2 }],
  } as NonNullable<typeof order.shell>
  return order
}

describe('Trang Khách hàng gộp', () => {
  it('bảng có đúng các cột, không có nút tạo khách và không nhắc cọc vỏ', async () => {
    renderPage()
    const table = await screen.findByRole('table', {}, wait)
    expect(within(table).getAllByRole('columnheader').map((cell) => cell.textContent)).toEqual(
      ['Khách hàng', 'Nhóm', 'Nợ hiện tại', 'Vỏ đang mượn', 'Hạn gần nhất', 'Thao tác'],
    )
    expect(screen.queryByRole('link', { name: /Thêm khách/ })).toBeNull()
    expect(screen.queryByRole('button', { name: /Thêm khách/ })).toBeNull()
    expect(document.body.textContent).not.toMatch(/cọc/i)
  })

  it('menu 3 chấm dùng được bằng bàn phím, đóng bằng Esc và bấm ra ngoài, không mở ngăn chi tiết', async () => {
    const user = userEvent.setup()
    const router = renderPage()
    await screen.findByRole('table', {}, wait)
    const trigger = screen.getAllByRole('button', { name: 'Thao tác' })[0]!
    trigger.focus()
    await user.keyboard('{Enter}')
    expect(document.activeElement?.textContent).toBe('Xem')
    await user.keyboard('{ArrowDown}')
    expect(document.activeElement?.textContent).toBe('Sửa thông tin khách')
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('menu')).toBeNull()
    expect(document.activeElement).toBe(trigger)
    await user.click(trigger)
    await user.click(document.body)
    expect(screen.queryByRole('menu')).toBeNull()
    expect(screen.queryByRole('dialog')).toBeNull()
    await user.click(trigger)
    await user.click(screen.getByRole('menuitem', { name: 'Sửa thông tin khách' }))
    expect(router.state.location.pathname).toMatch(/\/edit$/)
  })

  it('bấm tên khách mở ngăn có 3 tab; Esc đóng và trả focus', async () => {
    const user = userEvent.setup()
    const router = renderPage()
    await screen.findByRole('table', {}, wait)
    const [first] = await allCustomers()
    const name = screen.getByRole('link', { name: first!.name })
    await user.click(name)
    const drawer = await screen.findByRole('dialog', {}, wait)
    expect((await within(drawer).findAllByRole('tab', {}, wait)).map((item) => item.textContent)).toEqual(['Công nợ', 'Vỏ', 'Lịch sử đơn'])
    expect(search(router).get('customer')).toBe(first!.id)
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(search(router).get('customer')).toBeNull()
    expect(document.activeElement).toBe(name)
  })

  it('Thu nợ dùng hộp ghi nhận thanh toán hiện có và cập nhật số nợ', async () => {
    const user = userEvent.setup()
    const debtor = (await allCustomers()).find((item) => item.totalDebt > 0)!
    renderPage(`/customers?customer=${debtor.id}&tab=debts`)
    const list = await screen.findByRole('list', { name: 'Khoản còn nợ' }, wait)
    await user.click(within(list).getAllByRole('button', { name: /^Thu nợ/ })[0]!)
    await user.click(await screen.findByRole('button', { name: 'Thu đủ' }, wait))
    await user.click(screen.getByRole('button', { name: 'Ghi nhận thanh toán' }))
    await waitFor(async () => {
      const after = await customerService.get(debtor.id)
      expect(after.totalDebt).toBeLessThan(debtor.totalDebt)
    }, wait)
    const receivables = await debtService.list({ q: debtor.code, group: 'ALL', status: 'ALL', dueFrom: null, dueTo: null, page: 1, pageSize: 100 })
    const remaining = receivables.items.reduce((sum, item) => sum + item.remaining, 0)
    expect(remaining).toBe((await customerService.get(debtor.id)).totalDebt)
  }, 15_000)

  it('Thu hồi vỏ một phần gọi service hiện có và số còn nợ giảm', async () => {
    const user = userEvent.setup()
    const order = borrowShells()
    renderPage(`/customers?customer=${order.customer.id}&tab=containers`)
    await user.click(await screen.findByRole('button', { name: `Thu hồi vỏ đơn ${order.code}` }, wait))
    const input = await screen.findByLabelText('Số vỏ thu lại')
    await user.clear(input)
    await user.type(input, '1')
    await user.click(screen.getByRole('button', { name: 'Xác nhận thu hồi' }))
    await waitFor(() => expect(getOrderStore().orders.find((item) => item.id === order.id)!.shell!.returnedQuantity).toBe(1), wait)
  }, 15_000)

  it('khách LE: tab Vỏ giải thích chỉ khách quán được mượn', async () => {
    const retail = (await allCustomers()).find((item) => item.group === 'LE')!
    renderPage(`/customers?customer=${retail.id}&tab=containers`)
    expect(await screen.findByText('Chỉ khách quán (QUAN) được mượn vỏ.', {}, wait)).toBeTruthy()
  })

  it.each([
    ['debts', 'debt'],
    ['containers', 'shell'],
    ['shells', 'shell'],
  ])('link cũ ?tab=%s đổi thành bộ lọc %s=1', async (tab, key) => {
    const router = renderPage(`/customers?tab=${tab}`)
    await waitFor(() => expect(search(router).get(key)).toBe('1'))
    expect(search(router).get('tab')).toBeNull()
  })
})
