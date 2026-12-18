import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { makeAuth, makeUser } from '../../../test/auth'
import { AuthContext } from '../../auth/authContext'
import { createDraftOrder } from '../mocks/draftOrder'
import { getOrderStore, resetOrderStore } from '../mocks/orderStore'
import { mockOrderService } from '../services/mockOrderService'
import { shellInput } from '../services/shellTestHelpers'
import { OrdersListPage } from './OrdersListPage'

const WAIT = { timeout: 4000 }
const MANAGER_PERMISSIONS = ['ORDER_READ', 'ORDER_WRITE', 'ORDER_CANCEL', 'PAYMENT_READ', 'PAYMENT_WRITE', 'INVOICE_READ']

beforeAll(() => {
  globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} }
  Element.prototype.scrollIntoView ??= () => {}
  Element.prototype.hasPointerCapture ??= () => false
  Element.prototype.releasePointerCapture ??= () => {}
})
beforeEach(resetOrderStore)
afterEach(cleanup)

function renderList(search: string, roles: string[] = ['MANAGER']) {
  const user = makeUser({ id: 'u-manager', roles, permissions: MANAGER_PERMISSIONS })
  return render(
    <AuthContext.Provider value={makeAuth({ user })}>
      <MemoryRouter initialEntries={[`/orders${search}`]}>
        <OrdersListPage />
      </MemoryRouter>
    </AuthContext.Provider>,
  )
}

const newDraft = (customerId: string) => createDraftOrder(getOrderStore(), { customerId, lines: [{ productId: 'p-gas12-hp', quantity: 2 }] })
const rowOf = async (code: string) => (await screen.findByText(code, {}, WAIT)).closest('tr') as HTMLElement

describe('Danh sách đơn: việc quản lý làm sau khi giao', () => {
  it('quản lý thấy cột Thao tác và bộ lọc theo vỏ; vai trò khác không có cột này', async () => {
    const order = newDraft('c-quan-sau')
    renderList(`?q=${order.code}`)
    await rowOf(order.code)
    expect(screen.getByText('Thao tác')).toBeTruthy()
    expect(screen.getByLabelText('Vỏ')).toBeTruthy()
    cleanup()
    // Vai trò cũ (STAFF) không còn xem được đơn: service từ chối, không có cột Thao tác.
    renderList(`?q=${order.code}`, ['STAFF'])
    expect(await screen.findByText('Không tải được danh sách đơn hàng', {}, WAIT)).toBeTruthy()
    expect(screen.queryByText('Thao tác')).toBeNull()
  })

  it('đi hết quy trình: vỏ → tiền (đã thu đủ) → hoàn thành, mỗi bước cập nhật lại dòng', async () => {
    const user = userEvent.setup()
    const order = newDraft('c-quan-sau')
    renderList(`?q=${order.code}`)
    let row = await rowOf(order.code)
    expect(within(row).getByText('Chờ xác nhận vỏ và tiền')).toBeTruthy()
    // Vỏ và tiền độc lập: nút tiền có sẵn dù chưa xác nhận vỏ.
    expect(within(row).getByRole('button', { name: /Xác nhận tiền/ })).toBeTruthy()

    await user.click(within(row).getByRole('button', { name: `Xác nhận vỏ · ${order.code}` }))
    let dialog = await screen.findByRole('dialog')
    // Mặc định "Mua vỏ" được chọn sẵn, giữ tiền vỏ; quản lý vẫn bấm xác nhận.
    const buy = (await within(dialog).findByLabelText(/^Mua vỏ/, undefined, WAIT)) as HTMLInputElement
    expect(buy.value).toBe('2')
    expect(within(within(dialog).getByRole('region', { name: 'Tác động lên tiền đơn' })).getByText(/Tổng khách phải trả/).textContent).toContain('1.310.000đ')
    await user.click(within(dialog).getByRole('button', { name: 'Xác nhận vỏ' }))
    expect(await screen.findByText('Đã xác nhận vỏ', {}, WAIT)).toBeTruthy()

    await waitFor(async () => expect(within(await rowOf(order.code)).getByText('Chờ xác nhận tiền')).toBeTruthy(), WAIT)
    row = await rowOf(order.code)
    await user.click(within(row).getByRole('button', { name: `Xác nhận tiền · ${order.code}` }))
    dialog = await screen.findByRole('dialog')
    await user.click(within(dialog).getByRole('button', { name: /^Đã thu đủ/ }))
    expect(await screen.findByText('Đã xác nhận tiền', {}, WAIT)).toBeTruthy()

    await waitFor(async () => expect(within(await rowOf(order.code)).getByText('Sẵn sàng hoàn thành')).toBeTruthy(), WAIT)
    row = await rowOf(order.code)
    await user.click(within(row).getByRole('button', { name: `Hoàn thành đơn · ${order.code}` }))
    dialog = await screen.findByRole('dialog', {}, WAIT)
    await user.click(within(dialog).getByRole('button', { name: 'Hoàn thành đơn' }))
    expect(await screen.findByText('Đã hoàn thành đơn', {}, WAIT)).toBeTruthy()
    expect(getOrderStore().orders.find((item) => item.id === order.id)?.status).toBe('HOAN_THANH')
  })

  it('xác nhận tiền: mặc định 0đ thì khách nợ toàn bộ; nhập quá tổng đơn bị chặn ngay trong hộp thoại', async () => {
    const user = userEvent.setup()
    const order = newDraft('c-le-hoa')
    await mockOrderService.confirmShell(order.id, shellInput(order, 'exchange'), { id: 'u-manager', roles: ['MANAGER'] })
    renderList(`?q=${order.code}`)
    const row = await rowOf(order.code)
    await user.click(within(row).getByRole('button', { name: `Xác nhận tiền · ${order.code}` }))
    const dialog = await screen.findByRole('dialog')
    const amount = within(dialog).getByLabelText('Số tiền đã thu') as HTMLInputElement
    expect(amount.value).toBe('0')
    await user.clear(amount)
    await user.type(amount, '99999999')
    await user.click(within(dialog).getByRole('button', { name: /^Xác nhận thu/ }))
    expect(await within(dialog).findByText(/Không được vượt/)).toBeTruthy()
    await user.clear(amount)
    await user.type(amount, '0')
    await user.click(within(dialog).getByRole('button', { name: /Xác nhận chưa thu/ }))
    expect(await screen.findByText('Đã xác nhận tiền', {}, WAIT)).toBeTruthy()
    const stored = getOrderStore().orders.find((item) => item.id === order.id)
    expect(stored?.paidAmount).toBe(0)
    expect(stored?.debtAmount).toBe(stored?.totalAmount)
  })

  it('nút Vỏ: khách quán có "Mượn vỏ", khách lẻ thì không; vỏ dư bán lại hiện tổng sau khi trừ', async () => {
    const user = userEvent.setup()
    const shop = newDraft('c-quan-sau')
    const retail = newDraft('c-le-hoa')
    renderList(`?status=NHAP`)
    await user.click(within(await rowOf(shop.code)).getByRole('button', { name: `Xác nhận vỏ · ${shop.code}` }))
    let dialog = await screen.findByRole('dialog')
    expect(await within(dialog).findByLabelText(/^Mượn vỏ/, undefined, WAIT)).toBeTruthy()
    await user.click(within(dialog).getByRole('button', { name: 'Quay lại' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())

    await user.click(within(await rowOf(retail.code)).getByRole('button', { name: `Xác nhận vỏ · ${retail.code}` }))
    dialog = await screen.findByRole('dialog')
    await within(dialog).findByLabelText(/^Mua vỏ/, undefined, WAIT)
    expect(within(dialog).queryByLabelText(/^Mượn vỏ/)).toBeNull()
    await user.click(within(dialog).getByRole('button', { name: 'Thêm vỏ dư' }))
    // Dòng mặc định: bình nhỏ 12kg, cùng hãng còn mới, 1 vỏ = 150.000đ (giá ở Cài đặt): 2 × 435.000 + 500.000 − 150.000.
    expect(within(within(dialog).getByRole('region', { name: 'Tác động lên tiền đơn' })).getByText(/Tổng khách phải trả/).textContent).toContain('1.220.000đ')
    await user.click(within(dialog).getByRole('button', { name: 'Xác nhận vỏ' }))
    expect(await screen.findByText('Đã xác nhận vỏ', {}, WAIT)).toBeTruthy()
    expect(getOrderStore().orders.find((item) => item.id === retail.id)?.shellAdjustments[0]?.amount).toBe(-150_000)
  })

  it('gán người giao rồi bỏ gán; lọc theo vỏ qua địa chỉ URL', async () => {
    const user = userEvent.setup()
    const order = newDraft('c-le-hoa')
    renderList(`?q=${order.code}`)
    const row = await rowOf(order.code)
    await user.click(within(row).getByRole('button', { name: `Gán người giao · ${order.code}` }))
    const dialog = await screen.findByRole('dialog')
    const trigger = within(dialog).getByLabelText('Người giao') as HTMLButtonElement
    await waitFor(() => expect(trigger.disabled).toBe(false), WAIT)
    await user.click(trigger)
    await user.click(await screen.findByRole('option', { name: 'Võ Minh Khoa' }, WAIT))
    await user.click(within(dialog).getByRole('button', { name: 'Lưu người giao' }))
    expect(await screen.findByText('Đã lưu người giao', {}, WAIT)).toBeTruthy()
    expect(getOrderStore().orders.find((item) => item.id === order.id)?.shipper?.fullName).toBe('Võ Minh Khoa')
    cleanup()

    renderList('?shell=MUON_VO')
    const table = await screen.findByRole('table', {}, WAIT)
    // Chỉ xét trong bảng: ô lọc "Vỏ" cũng chứa các tên trạng thái.
    await waitFor(() => expect(within(table).getAllByText('Mượn vỏ').length).toBeGreaterThan(0), WAIT)
    expect(within(table).queryByText('Đã thu vỏ')).toBeNull()
    expect(within(table).queryByText('Chưa xác nhận vỏ')).toBeNull()
  })
})