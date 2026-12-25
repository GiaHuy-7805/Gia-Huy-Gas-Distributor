// @vitest-environment jsdom
import { cleanup, render, screen, within, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { getOrderStore, resetOrderStore } from '../src/features/orders/mocks/orderStore'
import { SettingsPage } from '../src/features/settings/pages/SettingsPage'

beforeAll(() => {
  // jsdom thiếu một số API mà Radix cần
  globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} }
  Element.prototype.scrollIntoView ??= () => {}
  Element.prototype.hasPointerCapture ??= () => false
  Element.prototype.releasePointerCapture ??= () => {}
})
afterEach(cleanup)
// Giá vỏ nằm trong kho đơn hàng dùng chung; đưa về mặc định để các test không ảnh hưởng nhau.
beforeEach(resetOrderStore)

function mount(initial = '/settings') {
  const router = createMemoryRouter(
    [{ path: '/settings', element: <SettingsPage /> }, { path: '/users', element: <p>USERS PAGE</p> }, { path: '/dashboard', element: <p>DASH</p> }],
    { initialEntries: [initial] },
  )
  render(<RouterProvider router={router} />)
  return router
}
const wait = { timeout: 3000 }

describe('Settings QA', () => {
  it('không có khung nhắc demo + store form load, dirty, validation, save', async () => {
    const user = userEvent.setup()
    mount()
    const name = (await screen.findByLabelText(/Tên cửa hàng/, undefined, wait)) as HTMLInputElement
    expect(name.value).toContain('Gas Gia Huy')
    expect(screen.queryByText('Đang xem dữ liệu demo')).toBeNull()
    expect((screen.getByRole('button', { name: 'Lưu thay đổi' }) as HTMLButtonElement).disabled).toBe(true)
    await user.type(name, ' 2')
    expect(screen.getByText('Có thay đổi chưa lưu')).toBeTruthy()
    // invalid phone
    const phone = screen.getByLabelText(/Số điện thoại/)
    await user.clear(phone); await user.type(phone, '12')
    await user.click(screen.getByRole('button', { name: 'Lưu thay đổi' }))
    expect(await screen.findByText(/Số điện thoại chưa đúng/)).toBeTruthy()
    expect(phone.getAttribute('aria-invalid')).toBe('true')
    await user.clear(phone); await user.type(phone, '0909 111 222')
    await user.click(screen.getByRole('button', { name: 'Lưu thay đổi' }))
    expect(await screen.findByText(/Đã lưu thông tin cửa hàng lúc/, undefined, wait)).toBeTruthy()
    expect(screen.getByText('Chưa có thay đổi')).toBeTruthy()
  })

  it('cancel reverts draft', async () => {
    const user = userEvent.setup()
    mount()
    const name = (await screen.findByLabelText(/Tên cửa hàng/, undefined, wait)) as HTMLInputElement
    const before = name.value
    await user.type(name, 'xyz')
    await user.click(screen.getByRole('button', { name: /Hủy thay đổi/ }))
    expect(name.value).toBe(before)
  })

  it('blocks route leave when dirty and lets user stay / leave', async () => {
    const user = userEvent.setup()
    const router = mount()
    const name = await screen.findByLabelText(/Tên cửa hàng/, undefined, wait)
    await user.type(name, 'x')
    await router.navigate('/dashboard')
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByText('Rời trang mà chưa lưu?')).toBeTruthy()
    await user.click(within(dialog).getByRole('button', { name: 'Ở lại chỉnh sửa' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/settings'))
    await router.navigate('/dashboard')
    await user.click(await screen.findByRole('button', { name: 'Rời đi, bỏ thay đổi' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/dashboard'))
  })

  it('clean page does not block', async () => {
    const router = mount()
    await screen.findByLabelText(/Tên cửa hàng/, undefined, wait)
    await router.navigate('/dashboard')
    await waitFor(() => expect(router.state.location.pathname).toBe('/dashboard'))
  })

  it('parameters: validation, confirm dialog with old→new, save', async () => {
    const user = userEvent.setup()
    mount('/settings?tab=parameters')
    const cycle = (await screen.findByLabelText(/Kỳ thu nợ mặc định/, undefined, wait)) as HTMLInputElement
    await user.clear(cycle); await user.type(cycle, '45')
    await user.click(screen.getByRole('button', { name: 'Lưu thay đổi' }))
    expect(await screen.findByText(/Kỳ thu nợ từ 1 đến 30 ngày/)).toBeTruthy()
    expect(screen.queryByRole('dialog')).toBeNull()
    await user.clear(cycle); await user.type(cycle, '20')
    const buyback = screen.getByLabelText('Thu mua vỏ: khác hãng · bình nhỏ 12kg') as HTMLInputElement
    await user.clear(buyback); await user.type(buyback, '110000')
    await user.click(screen.getByRole('button', { name: 'Lưu thay đổi' }))
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByText('100.000đ')).toBeTruthy()
    expect(within(dialog).getByText('110.000đ')).toBeTruthy()
    expect(within(dialog).getByText('20 ngày')).toBeTruthy()
    await user.click(within(dialog).getByRole('button', { name: 'Lưu thông số' }))
    expect(await screen.findByText(/Đã lưu thông số hệ thống lúc/, undefined, wait)).toBeTruthy()
    await user.click(screen.getByRole('tab', { name: /Cửa hàng/ }))
    expect(buyback.value).toBe('110.000')
  })

  it('parameters: bảng giá vỏ có đủ 8 ô với giá mặc định, thiếu ô nào báo lỗi đúng ô đó', async () => {
    const user = userEvent.setup()
    mount('/settings?tab=parameters')
    const input = (label: string) => screen.getByLabelText(label) as HTMLInputElement
    await screen.findByLabelText('Giá vỏ bán cho khách · bình nhỏ 12kg', undefined, wait)
    const expected: [string, string][] = [
      ['Giá vỏ bán cho khách · bình nhỏ 12kg', '250.000'],
      ['Giá vỏ bán cho khách · bình lớn 45kg', '1.500.000'],
      ['Thu mua vỏ: cùng hãng, còn mới · bình nhỏ 12kg', '150.000'],
      ['Thu mua vỏ: cùng hãng, còn mới · bình lớn 45kg', '1.200.000'],
      ['Thu mua vỏ: cùng hãng, đã cũ · bình nhỏ 12kg', '120.000'],
      ['Thu mua vỏ: cùng hãng, đã cũ · bình lớn 45kg', '1.000.000'],
      ['Thu mua vỏ: khác hãng · bình nhỏ 12kg', '100.000'],
      ['Thu mua vỏ: khác hãng · bình lớn 45kg', '800.000'],
    ]
    for (const [label, value] of expected) expect(input(label).value).toBe(value)
    expect(screen.queryByLabelText(/Tiền cọc vỏ/)).toBeNull()

    const largeSale = input('Giá vỏ bán cho khách · bình lớn 45kg')
    await user.clear(largeSale)
    await user.click(screen.getByRole('button', { name: 'Lưu thay đổi' }))
    expect(await screen.findByText(/Nhập giá vỏ bán cho khách \(bình lớn 45kg\)/)).toBeTruthy()
    expect(largeSale.getAttribute('aria-invalid')).toBe('true')
    expect(input('Giá vỏ bán cho khách · bình nhỏ 12kg').getAttribute('aria-invalid')).toBeNull()
    expect(screen.queryByRole('dialog')).toBeNull()
    await user.type(largeSale, '300000')
    expect(largeSale.getAttribute('aria-invalid')).toBeNull()
  })

  it('parameters: đổi giá vỏ ở Cài đặt có hiệu lực ngay cho kho đơn hàng', async () => {
    const user = userEvent.setup()
    mount('/settings?tab=parameters')
    const sale = (await screen.findByLabelText('Giá vỏ bán cho khách · bình nhỏ 12kg', undefined, wait)) as HTMLInputElement
    await user.clear(sale); await user.type(sale, '280000')
    await user.click(screen.getByRole('button', { name: 'Lưu thay đổi' }))
    const dialog = await screen.findByRole('dialog')
    await user.click(within(dialog).getByRole('button', { name: 'Lưu thông số' }))
    await screen.findByText(/Đã lưu thông số hệ thống lúc/, undefined, wait)
    expect(getOrderStore().config.shellPricing.salePrice.NHO).toBe(280_000)
    expect(getOrderStore().config.shellPricing.salePrice.LON).toBe(1_500_000)
  })

  it('prices: set new price keeps history, rejects past date and duplicate date', async () => {
    const user = userEvent.setup()
    mount('/settings?tab=prices')
    await screen.findByText('Gas bình nhỏ', undefined, wait)
    const row = screen.getByText('Gas bình nhỏ').closest('tr')!
    await user.click(within(row).getByRole('button', { name: /Đặt giá mới/ }))
    let dialog = await screen.findByRole('dialog')
    await user.click(within(dialog).getByRole('button', { name: 'Đặt giá mới' }))
    expect(await within(dialog).findByText(/Nhập giá bán lớn hơn 0/)).toBeTruthy()
    await user.type(within(dialog).getByLabelText(/Giá mới/), '230000')
    expect(within(dialog).getByText(/Tăng 20.000đ/)).toBeTruthy()
    const date = within(dialog).getByLabelText(/Áp dụng từ ngày/)
    await user.clear(date); await user.type(date, '2020-01-01')
    await user.click(within(dialog).getByRole('button', { name: 'Đặt giá mới' }))
    expect(await within(dialog).findByText(/không được ở quá khứ/)).toBeTruthy()
    await user.clear(date); await user.type(date, '2027-02-01')
    await user.click(within(dialog).getByRole('button', { name: 'Đặt giá mới' }))
    expect(await screen.findByText(/Đã đặt giá mới cho Gas bình nhỏ/, undefined, wait)).toBeTruthy()
    const row2 = screen.getByText('Gas bình nhỏ').closest('tr')!
    expect(within(row2).getByText('210.000đ')).toBeTruthy()   // giá hiện tại không bị ghi đè
    expect(within(row2).getByText('230.000đ')).toBeTruthy()
    await user.click(within(row2).getByRole('button', { name: /Lịch sử giá/ }))
    dialog = await screen.findByRole('dialog')
    expect(await within(dialog).findByText('Đang áp dụng', undefined, wait)).toBeTruthy()
    expect(within(dialog).getByText('Chờ áp dụng')).toBeTruthy()
    expect(within(dialog).getByText('195.000đ')).toBeTruthy()
  })

  it('delivery: tab Người giao hàng quản lý DeliveryPerson, không có tài khoản/vai trò, không cho đặt username/mật khẩu', async () => {
    const user = userEvent.setup()
    mount('/settings?tab=delivery')
    const seed = getOrderStore().deliveryPeople
    const active = seed.find((person) => person.status === 'DANG_LAM')!
    const inactive = seed.find((person) => person.status === 'DA_NGHI')
    await screen.findByText(active.fullName, undefined, wait)
    // Không phải trang tài khoản: không có cột vai trò/tài khoản, không có liên kết sang trang Người dùng.
    expect(screen.queryByText(/Vai trò/)).toBeNull()
    expect(screen.queryByRole('link', { name: /Mở trang Người dùng/ })).toBeNull()
    if (inactive) expect(screen.queryByText(inactive.fullName)).toBeNull()
    await user.click(screen.getByRole('button', { name: /Đã nghỉ/ }))
    expect(screen.queryByText(active.fullName)).toBeNull()
    // Liên kết cũ ?tab=staff vẫn mở đúng tab mới.
    cleanup()
    mount('/settings?tab=staff')
    expect(await screen.findByText(active.fullName, undefined, wait)).toBeTruthy()
  })

  it('catalogs: need ≥1 active method, duplicate name, add/remove, save', async () => {
    const user = userEvent.setup()
    mount('/settings?tab=catalogs')
    await screen.findByText('Hình thức thanh toán', undefined, wait)
    await user.click(screen.getByRole('button', { name: /Thêm hình thức thanh toán/ }))
    const inputs = screen.getAllByPlaceholderText('Ví dụ: Tiền mặt')
    await user.type(inputs.at(-1)!, 'tiền mặt')
    await user.click(screen.getByRole('button', { name: 'Lưu thay đổi' }))
    expect(await screen.findByText(/Tên này đã có/)).toBeTruthy()
    await user.clear(inputs.at(-1)!); await user.type(inputs.at(-1)!, 'Ví điện tử')
    await user.click(screen.getByRole('button', { name: 'Lưu thay đổi' }))
    expect(await screen.findByText(/Đã lưu danh mục lúc/, undefined, wait)).toBeTruthy()
    expect(screen.queryByRole('button', { name: /Xóa dòng mới/ })).toBeNull() // dòng đã lưu không xóa được
    // Chuyển khoản bị khóa: không dùng cho thu tiền mới (chỉ tiền mặt).
    expect(screen.getByText('Chưa dùng')).toBeTruthy()
    expect(screen.queryByText(/Trạng thái vỏ/)).toBeNull()
  })

  it('tab keeps unsaved edits when switching tabs; dirty marker', async () => {
    const user = userEvent.setup()
    mount()
    const name = (await screen.findByLabelText(/Tên cửa hàng/, undefined, wait)) as HTMLInputElement
    await user.type(name, '!!')
    await user.click(screen.getByRole('tab', { name: /Bảng giá/ }))
    expect(screen.getByRole('tab', { name: /Cửa hàng/ }).textContent).toContain('có thay đổi chưa lưu')
    await user.click(screen.getByRole('tab', { name: /Cửa hàng/ }))
    expect(name.value.endsWith('!!')).toBe(true)
  })
})