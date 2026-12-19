// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { getOrderStore, resetOrderStore } from '../orders/mocks/orderStore'
import { orderRecordsService } from '../orders/services/orderRecordsService'
import type { OrderDetail, OrderViewer } from '../orders/types'
import { PERMISSIONS } from '../auth/permissions'
import { AuthContext } from '../auth/authContext'
import { cylinderPolicy } from './permissions'
import { buildOpenShellDebts } from './mocks/mockCylinders'
import { CylindersPage } from './pages/CylindersPage'
import { cylinderService } from './services/cylinderService'

beforeAll(() => {
  globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} }
  Element.prototype.scrollIntoView ??= () => {}
  Element.prototype.hasPointerCapture ??= () => false
  Element.prototype.releasePointerCapture ??= () => {}
})
afterEach(cleanup)
beforeEach(resetOrderStore)

const manager: OrderViewer = { id: 'u-manager', roles: ['MANAGER'] }
const query = { q: '', group: '' as const, page: 1, pageSize: 100 }
const wait = { timeout: 3000 }

/** Gán trạng thái vỏ cho một đơn có hàng kèm vỏ trong kho chung (dữ liệu thử), trả về đơn đó. */
function withShell(order: OrderDetail, shell: Partial<NonNullable<OrderDetail['shell']>> & { allocations: NonNullable<OrderDetail['shell']>['allocations']; borrowedQuantity: number }): OrderDetail {
  order.shell = { status: 'MUON_VO', quantity: 6, confirmedAt: '2026-12-01T03:00:00.000Z', confirmedBy: null, buybacks: [], ...shell } as NonNullable<OrderDetail['shell']>
  return order
}
const shellOrders = () => getOrderStore().orders.filter((order) => order.status !== 'HUY' && order.lines.some((line) => line.shell))
const outstandingTotal = async () => (await cylinderService.listDebtCustomers(query, manager)).items.reduce((sum, item) => sum + item.outstandingQuantity, 0)

describe('Vỏ bình · số vỏ đang nợ', () => {
  it('bằng tổng (borrowedQuantity − returnedQuantity) của các đơn chưa hủy, đúng với dữ liệu mẫu', async () => {
    const expected = getOrderStore().orders
      .filter((order) => order.status !== 'HUY' && order.shell)
      .reduce((sum, order) => sum + Math.max(0, order.shell!.borrowedQuantity - (order.shell!.returnedQuantity ?? 0)), 0)
    expect(await outstandingTotal()).toBe(expected)
  })

  it('một đơn vừa mua, vừa đổi, vừa mượn: chỉ tính phần mượn, mỗi (đơn, loại bình) một khoản, không đếm lặp', async () => {
    const [order] = shellOrders()
    withShell(order, { allocations: [{ size: 'NHO', buy: 1, exchange: 1, borrow: 2 }, { size: 'LON', buy: 0, exchange: 1, borrow: 1 }], borrowedQuantity: 3, returnedQuantity: 0 })
    const mine = buildOpenShellDebts().filter((debt) => debt.order.id === order.id)
    expect(mine.map((debt) => [debt.cylinderType, debt.outstandingQuantity]).sort()).toEqual([['LON', 1], ['NHO', 2]])
    expect(new Set(mine.map((debt) => debt.id)).size).toBe(mine.length)
    const summary = (await cylinderService.listDebtCustomers(query, manager)).items.find((item) => item.customer.id === order.customer.id)!
    expect(summary.debts.filter((debt) => debt.order.id === order.id).reduce((sum, debt) => sum + debt.outstandingQuantity, 0)).toBe(3)
    expect(summary.orders.filter((ref) => ref.id === order.id).length).toBeGreaterThanOrEqual(1)
  })

  it('thu lại một phần ở Danh sách đơn thì trang Vỏ bình giảm đúng số, thu đủ thì khoản nợ biến mất', async () => {
    const [order] = shellOrders()
    withShell(order, { allocations: [{ size: 'NHO', buy: 0, exchange: 0, borrow: 3 }], borrowedQuantity: 3, returnedQuantity: 0 })
    const before = await outstandingTotal()
    await orderRecordsService.returnShell(order.id, 1, manager)
    expect(await outstandingTotal()).toBe(before - 1)
    await orderRecordsService.returnShell(order.id, 2, manager)
    expect(await outstandingTotal()).toBe(before - 3)
    expect(buildOpenShellDebts().some((debt) => debt.order.id === order.id)).toBe(false)
  })

  it('số đã thu lại trừ lần lượt qua các loại bình', async () => {
    const [order] = shellOrders()
    withShell(order, { allocations: [{ size: 'NHO', buy: 0, exchange: 0, borrow: 2 }, { size: 'LON', buy: 0, exchange: 0, borrow: 2 }], borrowedQuantity: 4, returnedQuantity: 3 })
    const mine = buildOpenShellDebts().filter((debt) => debt.order.id === order.id)
    expect(mine).toHaveLength(1)
    expect(mine[0]).toMatchObject({ cylinderType: 'LON', quantity: 2, returnedQuantity: 1, outstandingQuantity: 1 })
  })

  it('đơn đã hủy hoặc không mượn vỏ không tạo nợ', async () => {
    const orders = shellOrders()
    withShell(orders[0], { allocations: [{ size: 'NHO', buy: 0, exchange: 0, borrow: 2 }], borrowedQuantity: 2, returnedQuantity: 0 })
    orders[0].status = 'HUY'
    withShell(orders[1], { status: 'MUA_VO', allocations: [{ size: 'NHO', buy: 2, exchange: 0, borrow: 0 }], borrowedQuantity: 0 })
    const ids = buildOpenShellDebts().map((debt) => debt.order.id)
    expect(ids).not.toContain(orders[0].id)
    expect(ids).not.toContain(orders[1].id)
  })
})

describe('Vỏ bình · trang', () => {
  function mount(initial = '/containers') {
    const router = createMemoryRouter([{ path: '/containers', element: <CylindersPage /> }], { initialEntries: [initial] })
    const user = { id: 'u-manager', username: 'quanly', fullName: 'Quản lý', roles: ['MANAGER'], permissions: [PERMISSIONS.shellRead, PERMISSIONS.depositRefund], mustChangePassword: false }
    render(
      <AuthContext.Provider value={{ status: 'authenticated', user, establishSession() {}, clearSession() {} } as never}>
        <RouterProvider router={router} />
      </AuthContext.Provider>,
    )
  }

  it('không có tab Trạng thái vỏ, không có nhãn Chưa/Đã thu hồi; tab cọc và hoàn cọc cũ vẫn truy cập được', async () => {
    const user = userEvent.setup()
    mount()
    const tablist = await screen.findByRole('tablist', undefined, wait)
    const names = within(tablist).getAllByRole('tab').map((tab) => tab.textContent)
    expect(names).toEqual(['Vỏ đang mượn', 'Cọc vỏ', 'Hoàn cọc'])
    expect(screen.queryByText(/Trạng thái vỏ|Chưa thu hồi|Đã thu hồi/)).toBeNull()
    await user.click(within(tablist).getByRole('tab', { name: 'Cọc vỏ' }))
    expect(within(tablist).getByRole('tab', { name: 'Cọc vỏ' }).getAttribute('aria-selected')).toBe('true')
    await user.click(within(tablist).getByRole('tab', { name: 'Hoàn cọc' }))
    expect(within(tablist).getByRole('tab', { name: 'Hoàn cọc' }).getAttribute('aria-selected')).toBe('true')
    expect(screen.queryByText(/giao cho bạn/)).toBeNull()
  })

  it('tab Vỏ đang mượn chỉ theo dõi: không có nút thu hồi riêng', async () => {
    mount()
    await screen.findByText(/Vỏ còn nợ/, undefined, wait)
    expect(screen.queryByRole('button', { name: /thu hồi|ghi nhận trả|trả vỏ/i })).toBeNull()
  })

  it('cọc vỏ cũ giữ nguyên để xem; hoàn cọc chỉ ADMIN/MANAGER; mọi vai trò khác bị từ chối', async () => {
    const page = await cylinderService.listDeposits({ q: '', status: '', cylinderType: '', page: 1, pageSize: 20 }, manager)
    expect(page.total).toBeGreaterThan(0)
    await expect(cylinderService.listDebtCustomers(query, { id: 'x', roles: [] })).rejects.toMatchObject({ status: 403 })
    await expect(cylinderService.listDeposits({ q: '', status: '', cylinderType: '', page: 1, pageSize: 20 }, { id: 'x', roles: [] })).rejects.toMatchObject({ status: 403 })
    expect(await cylinderService.getRefundMethods(manager)).toEqual(['Tiền mặt'])
    expect(Object.keys(cylinderPolicy).sort()).toEqual(['canRefundDeposit', 'canViewBorrowed', 'canViewDeposits'])
  })
})
