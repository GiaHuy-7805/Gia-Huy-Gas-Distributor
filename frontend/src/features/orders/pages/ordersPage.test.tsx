import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { addDaysIso } from '../../../shared/utils/date'
import { getVietnamDateKey, toVietnamDateKey } from '../../../shared/utils/format'
import { makeAuth, makeUser } from '../../../test/auth'
import { AuthContext } from '../../auth/authContext'
import { createDraftOrder } from '../mocks/draftOrder'
import { getOrderStore, resetOrderStore } from '../mocks/orderStore'
import { OrdersListPage } from './OrdersListPage'

const WAIT = { timeout: 4000 }
const PERMISSIONS = ['ORDER_READ', 'ORDER_WRITE', 'ORDER_CANCEL', 'PAYMENT_READ', 'PAYMENT_WRITE', 'INVOICE_READ']
const today = getVietnamDateKey()

beforeAll(() => {
  globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} }
  Element.prototype.scrollIntoView ??= () => {}
  Element.prototype.hasPointerCapture ??= () => false
  Element.prototype.releasePointerCapture ??= () => {}
})
beforeEach(resetOrderStore)
afterEach(cleanup)

function renderPage(search = '') {
  const user = makeUser({ id: 'u-manager', roles: ['MANAGER'], permissions: PERMISSIONS })
  return render(
    <AuthContext.Provider value={makeAuth({ user })}>
      <MemoryRouter initialEntries={[`/orders${search}`]}><OrdersListPage /></MemoryRouter>
    </AuthContext.Provider>,
  )
}
const newDraft = (customerId = 'c-quan-sau', shellCount = 0) =>
  createDraftOrder(getOrderStore(), { customerId, lines: [{ productId: 'p-gas12-hp', quantity: 2, shellCount }] })
const rowOf = async (code: string) => (await screen.findByText(code, {}, WAIT)).closest('tr') as HTMLElement

describe('Trang Đơn hàng: danh sách', () => {
  it('bảng gọn không cuộn ngang: bỏ nút Xác nhận/In trực tiếp trên dòng, đưa vào menu 3 chấm và bấm dòng để mở chi tiết', async () => {
    const user = userEvent.setup()
    const draft = newDraft()
    const done = getOrderStore().orders.find((order) => order.status === 'HOAN_THANH' && toVietnamDateKey(order.createdAt) === today)!
    renderPage()
    const row = await rowOf(draft.code)
    const headers = screen.getAllByRole('columnheader').map((cell) => cell.textContent ?? '')
    for (const removed of ['Thời gian', 'Người bán', 'Thanh toán', 'Thao tác']) expect(headers.join('|')).not.toContain(removed)
    // Không còn nút Xác nhận / In cồng kềnh làm tràn ngang bảng
    expect(within(row).queryByRole('button', { name: `Xác nhận đơn ${draft.code}` })).toBeNull()
    expect(within(row).queryByRole('button', { name: `In hóa đơn tạm tính ${draft.code}` })).toBeNull()
    expect(within(row).queryByText(/Khách (lẻ|quán)/)).toBeNull()

    await user.click(within(row).getByRole('button', { name: 'Thao tác' }))
    const menu = await screen.findByRole('menu')
    expect(within(menu).getAllByRole('menuitem').map((item) => item.textContent)).toEqual([
      'Xác nhận đơn',
      'In hóa đơn tạm tính',
      'Xem chi tiết',
      'Sửa đơn nháp',
      'Xóa',
    ])
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull())

    const doneRow = await rowOf(done.code)
    await user.click(within(doneRow).getByRole('button', { name: 'Thao tác' }))
    expect(within(await screen.findByRole('menu')).getAllByRole('menuitem').map((item) => item.textContent)).toEqual([
      'Xem chi tiết',
      'In hóa đơn',
    ])
  })

  it('mặc định chỉ đơn hôm nay; chọn khoảng ngày thì thấy cả đơn cũ', async () => {
    const older = getOrderStore().orders.find((order) => toVietnamDateKey(order.createdAt) !== today && order.status !== 'HUY')!
    renderPage()
    await screen.findByRole('table', {}, WAIT)
    expect((screen.getByLabelText('Từ ngày') as HTMLInputElement).value).toBe(today)
    expect(screen.queryByText(older.code)).toBeNull()
    cleanup()
    renderPage(`?from=${addDaysIso(today, -60)}&to=${today}&q=${older.code}`)
    expect(await screen.findByText(older.code, {}, WAIT)).toBeTruthy()
  })

  it('xóa nháp qua menu: đơn chuyển Đã hủy và biến khỏi danh sách của quản lý', async () => {
    const user = userEvent.setup()
    const draft = newDraft()
    renderPage()
    await user.click(within(await rowOf(draft.code)).getByRole('button', { name: 'Thao tác' }))
    await user.click(within(await screen.findByRole('menu')).getByRole('menuitem', { name: 'Xóa' }))
    await user.click(await screen.findByRole('button', { name: 'Xóa nháp' }))
    await waitFor(() => expect([...document.querySelectorAll('tr')].some((tr) => tr.textContent?.includes(draft.code))).toBe(false), WAIT)
    expect(getOrderStore().orders.find((order) => order.id === draft.id)?.status).toBe('HUY')
  })
})

describe('Trang Đơn hàng: form tạo đơn', () => {
  async function pickCustomerAndGas(user: ReturnType<typeof userEvent.setup>) {
    await user.click(await screen.findByRole('button', { name: /Tạo đơn/ }, WAIT))
    await user.type(await screen.findByLabelText(/Tìm khách/i, undefined, WAIT), 'Hoa')
    await user.click(await screen.findByRole('option', { name: /Nguyễn Thị Hoa/ }, WAIT))
    await user.type(await screen.findByLabelText(/Tìm sản phẩm/i), 'Hòa Phát 12')
    await user.click(await screen.findByRole('option', { name: /Gas Hòa Phát 12kg/ }, WAIT))
  }

  it('Vỏ kèm theo mặc định 0 và không vượt số bình; mỗi vỏ cộng giá vỏ bán; tạo xong là đơn nháp', async () => {
    const user = userEvent.setup()
    renderPage()
    await pickCustomerAndGas(user)
    await waitFor(() => expect(screen.getAllByText('435.000đ').length).toBeGreaterThan(0), WAIT)
    const box = screen.getByRole('group', { name: /Vỏ kèm theo Gas Hòa Phát 12kg/ })
    expect(within(box).getByText('0')).toBeTruthy()
    expect((within(box).getByRole('button', { name: /Thêm vỏ/ }) as HTMLButtonElement).disabled).toBe(false)
    await user.click(within(box).getByRole('button', { name: /Thêm vỏ/ }))
    // 1 bình, tối đa 1 vỏ: nút + tắt sau khi thêm đủ.
    expect((within(box).getByRole('button', { name: /Thêm vỏ/ }) as HTMLButtonElement).disabled).toBe(true)
    await waitFor(() => expect(screen.getAllByText('685.000đ').length).toBeGreaterThan(0), WAIT)
    expect(document.body.textContent).not.toMatch(/Tình huống vỏ|Hình thức thanh toán|Duyệt vượt hạn mức|Người bán|Kho:/)
    const before = getOrderStore().orders.length
    await user.click(screen.getByRole('button', { name: 'Tạo đơn nháp' }))
    await waitFor(() => expect(getOrderStore().orders.length).toBe(before + 1), WAIT)
    const created = getOrderStore().orders.at(-1)!
    expect(created.status).toBe('NHAP')
    expect(created).toMatchObject({ totalAmount: 685_000, paidAmount: 0, invoice: null })
    expect(created.invoiceNumber).toMatch(/^\d{8}-\d{3}$/)
    expect(await screen.findByText(created.code, {}, WAIT)).toBeTruthy()
  })

  it('giao tận nơi bắt buộc chọn người giao: chưa chọn thì không tạo được', async () => {
    const user = userEvent.setup()
    renderPage()
    await pickCustomerAndGas(user)
    const submit = screen.getByRole('button', { name: 'Tạo đơn nháp' }) as HTMLButtonElement
    expect(submit.disabled).toBe(false)
    await user.click(screen.getByLabelText(/Giao tận nơi/))
    const before = getOrderStore().orders.length
    await user.click(submit)
    expect(screen.getByText('Chọn người giao.')).toBeTruthy()
    expect(screen.getByLabelText(/Người giao/).getAttribute('aria-invalid')).toBe('true')
    expect(getOrderStore().orders.length).toBe(before)
    await user.selectOptions(screen.getByLabelText(/Người giao/), 'u-ship-khoa')
    expect(screen.queryByText('Chọn người giao.')).toBeNull()
    await user.click(submit)
    await waitFor(() => expect(getOrderStore().orders.length).toBe(before + 1), WAIT)
    expect(getOrderStore().orders.at(-1)?.shipper?.id).toBe('u-ship-khoa')
  })

  it('thiếu khách và hàng: bấm tạo đơn thì báo lỗi cạnh ô, không tạo đơn', async () => {
    const user = userEvent.setup()
    renderPage()
    await user.click(await screen.findByRole('button', { name: /Tạo đơn/ }, WAIT))
    const submit = await screen.findByRole('button', { name: 'Tạo đơn nháp' }, WAIT)
    expect(screen.queryByText('Chọn khách hàng.')).toBeNull()
    const before = getOrderStore().orders.length
    await user.click(submit)
    expect(screen.getByText('Chọn khách hàng.')).toBeTruthy()
    expect(screen.getByText('Thêm ít nhất một sản phẩm.')).toBeTruthy()
    expect(getOrderStore().orders.length).toBe(before)
  })

  it('không thấy khách thì tạo khách mới ngay trong ô tìm và tiếp tục tạo đơn', async () => {
    const user = userEvent.setup()
    renderPage()
    await user.click(await screen.findByRole('button', { name: /Tạo đơn/ }, WAIT))
    await user.type(await screen.findByLabelText(/Tìm khách/i, undefined, WAIT), 'Quán Mới Toanh')
    await user.click(await screen.findByText('+ Tạo khách mới', {}, WAIT))
    const form = await screen.findByRole('group', { name: 'Khách mới' })
    expect((within(form).getByLabelText('Tên khách') as HTMLInputElement).value).toBe('Quán Mới Toanh')
    const save = within(form).getByRole('button', { name: 'Lưu khách' }) as HTMLButtonElement
    expect(save.disabled).toBe(true)
    await user.type(within(form).getByLabelText('Số điện thoại'), '0911222333')
    await user.type(within(form).getByLabelText('Địa chỉ'), '5 Lê Lợi')
    await user.selectOptions(within(form).getByLabelText(/Nhóm/), 'QUAN')
    await user.click(save)
    expect(await screen.findByRole('heading', { name: 'Quán Mới Toanh' }, WAIT)).toBeTruthy()
    const created = getOrderStore().customers.find((customer) => customer.name === 'Quán Mới Toanh')!
    expect(created).toMatchObject({ group: 'QUAN', phone: '0911222333', address: '5 Lê Lợi', allowCredit: true })
  })
})

describe('Hộp Xác nhận', () => {
  it('một hộp duy nhất; trả thiếu vỏ thì ghi nợ vỏ; trả thiếu bắt buộc ngày hẹn hợp lệ rồi mới sáng nút', async () => {
    const user = userEvent.setup()
    const draft = newDraft('c-quan-sau', 1)
    renderPage()
    await user.click(within(await rowOf(draft.code)).getByRole('button', { name: 'Thao tác' }))
    await user.click(within(await screen.findByRole('menu')).getByRole('menuitem', { name: 'Xác nhận đơn' }))
    const dialog = await screen.findByRole('dialog', {}, WAIT)
    const region = await within(dialog).findByRole('region', { name: 'Tiền đơn' }, WAIT)
    // 2 bình × 405.000 + 1 vỏ kèm theo × 250.000
    expect(within(region).getByText(/Tổng khách phải trả/).closest('p')?.textContent).toContain('1.060.000đ')
    expect((within(dialog).getByLabelText('Khách trả (tiền mặt)') as HTMLInputElement).value).toBe('1060000')
    // Mặc định vỏ khách trả = số bình − vỏ mua; trả thiếu thì ghi nợ vỏ, tiền không đổi.
    expect((within(dialog).getByLabelText(/Trả vỏ Gas/) as HTMLInputElement).value).toBe('1')

    expect(within(dialog).queryByLabelText(/Mua vỏ/)).toBeNull()
    await user.clear(within(dialog).getByLabelText(/Trả vỏ Gas/))
    expect(await within(dialog).findByText('Khách nợ 1 vỏ')).toBeTruthy()
    expect(within(region).getByText(/Tổng khách phải trả/).closest('p')?.textContent).toContain('1.060.000đ')

    const confirm = within(dialog).getByRole('button', { name: 'Xác nhận' }) as HTMLButtonElement
    const suggestions = within(dialog).getByRole('group', { name: 'Gợi ý tiền khách trả trước' })
    await user.click(within(suggestions).getByRole('button', { name: '500.000đ' }))
    expect((within(dialog).getByLabelText('Khách trả (tiền mặt)') as HTMLInputElement).value).toBe('500000')
    await user.click(within(suggestions).getByRole('button', { name: /^Trả đủ/ }))
    expect((within(dialog).getByLabelText('Khách trả (tiền mặt)') as HTMLInputElement).value).toBe('1060000')
    await user.clear(within(dialog).getByLabelText('Khách trả (tiền mặt)'))
    await user.type(within(dialog).getByLabelText('Khách trả (tiền mặt)'), '999999999')
    expect(await within(dialog).findByText(/Không được vượt/)).toBeTruthy()
    expect(confirm.disabled).toBe(true)

    await user.clear(within(dialog).getByLabelText('Khách trả (tiền mặt)'))
    await user.type(within(dialog).getByLabelText('Khách trả (tiền mặt)'), '300000')
    expect(await within(dialog).findByText('Còn nợ 760.000đ')).toBeTruthy()
    const due = within(dialog).getByLabelText('Ngày hẹn thanh toán') as HTMLInputElement
    expect(due.value).toBe(addDaysIso(today, 30))
    expect(confirm.disabled).toBe(false)
    fireEvent.change(due, { target: { value: addDaysIso(today, -1) } })
    expect(confirm.disabled).toBe(true)
    fireEvent.change(due, { target: { value: '' } })
    expect(confirm.disabled).toBe(true)
    fireEvent.change(due, { target: { value: addDaysIso(today, 7) } })
    expect(confirm.disabled).toBe(false)

    await user.click(confirm)
    await waitFor(() => expect(getOrderStore().orders.find((order) => order.id === draft.id)?.status).toBe('HOAN_THANH'), WAIT)
    const stored = getOrderStore().orders.find((order) => order.id === draft.id)!
    expect(stored).toMatchObject({ paidAmount: 300_000, debtAmount: 760_000, debtDueDateChosen: true })
    expect(stored.shell?.borrowedQuantity).toBe(1)
    expect(stored.debtDueDate?.slice(0, 10)).toBe(addDaysIso(today, 7))
    expect(await screen.findByText(/hóa đơn \d{8}-\d{3}/, {}, WAIT)).toBeTruthy()
  })

  it('không còn ô Mua vỏ / Mượn vỏ; thiếu hàng hiện đề xuất giảm và phải tick duyệt mới sáng nút', async () => {
    const user = userEvent.setup()
    const draft = createDraftOrder(getOrderStore(), { customerId: 'c-le-hoa', lines: [{ productId: 'p-gas12-hp', quantity: 5, shellCount: 0 }] })
    getOrderStore().products.find((product) => product.id === 'p-gas12-hp')!.stockFull = 3
    renderPage()
    await user.click(within(await rowOf(draft.code)).getByRole('button', { name: 'Thao tác' }))
    await user.click(within(await screen.findByRole('menu')).getByRole('menuitem', { name: 'Xác nhận đơn' }))
    const dialog = await screen.findByRole('dialog', {}, WAIT)
    expect(await within(dialog).findByText(/đặt 5, kho 3\. Đề xuất giảm còn 3, giao sau 2/, {}, WAIT)).toBeTruthy()
    expect(within(dialog).queryByLabelText(/(Mua|Mượn) vỏ/)).toBeNull()
    const confirm = within(dialog).getByRole('button', { name: 'Xác nhận' }) as HTMLButtonElement
    expect(confirm.disabled).toBe(true)
    await user.click(within(dialog).getByRole('checkbox'))
    expect(confirm.disabled).toBe(false)
    await user.click(confirm)
    await waitFor(() => expect(getOrderStore().orders.some((order) => order.supplementOf?.orderId === draft.id)).toBe(true), WAIT)
    expect(await screen.findByText(/Bổ sung cho #/, {}, WAIT)).toBeTruthy()
  })
})
