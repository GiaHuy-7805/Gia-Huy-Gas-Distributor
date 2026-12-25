// @vitest-environment jsdom
import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { createDraftOrder } from '../orders/mocks/draftOrder'
import { getOrderStore, resetOrderStore } from '../orders/mocks/orderStore'
import { deliveryPersonService } from '../orders/services/deliveryPersonService'
import { getMockOrderSnapshot, mockOrderService } from '../orders/services/mockOrderService'
import type { OrderViewer } from '../orders/types'
import { SettingsPage } from './pages/SettingsPage'
import { settingsService } from './services/settingsService'
import type { SystemParameters } from './types'
import { buybackPriceKey, isBankTransferName, salePriceKey, validateCatalogs, validateDeliveryPerson, validateSystemParameters } from './utils'

beforeAll(() => {
  globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} }
  Element.prototype.scrollIntoView ??= () => {}
  Element.prototype.hasPointerCapture ??= () => false
  Element.prototype.releasePointerCapture ??= () => {}
})
afterEach(cleanup)
beforeEach(resetOrderStore)

const wait = { timeout: 3000 }
const manager: OrderViewer = { id: 'u-manager', roles: ['MANAGER'] }

function mount(initial: string) {
  const router = createMemoryRouter([{ path: '/settings', element: <SettingsPage /> }], { initialEntries: [initial] })
  render(<RouterProvider router={router} />)
}

/** Nhãn ô nhập trong bảng 8 giá: [nhãn, giá mặc định hiển thị, khóa trong kho đơn hàng]. */
const CELLS = [
  { label: 'Giá vỏ bán cho khách · bình nhỏ 12kg', shown: '250.000', read: () => getOrderStore().config.shellPricing.salePrice.NHO, next: '260000', saved: 260_000 },
  { label: 'Giá vỏ bán cho khách · bình lớn 45kg', shown: '1.500.000', read: () => getOrderStore().config.shellPricing.salePrice.LON, next: '270000', saved: 270_000 },
  { label: 'Thu mua vỏ: cùng hãng, còn mới · bình nhỏ 12kg', shown: '150.000', read: () => getOrderStore().config.shellPricing.buyback.CUNG_HANG_MOI.NHO, next: '155000', saved: 155_000 },
  { label: 'Thu mua vỏ: cùng hãng, còn mới · bình lớn 45kg', shown: '1.200.000', read: () => getOrderStore().config.shellPricing.buyback.CUNG_HANG_MOI.LON, next: '1550000', saved: 1_550_000 },
  { label: 'Thu mua vỏ: cùng hãng, đã cũ · bình nhỏ 12kg', shown: '120.000', read: () => getOrderStore().config.shellPricing.buyback.CUNG_HANG_CU.NHO, next: '125000', saved: 125_000 },
  { label: 'Thu mua vỏ: cùng hãng, đã cũ · bình lớn 45kg', shown: '1.000.000', read: () => getOrderStore().config.shellPricing.buyback.CUNG_HANG_CU.LON, next: '1250000', saved: 1_250_000 },
  { label: 'Thu mua vỏ: khác hãng · bình nhỏ 12kg', shown: '100.000', read: () => getOrderStore().config.shellPricing.buyback.KHAC_HANG.NHO, next: '105000', saved: 105_000 },
  { label: 'Thu mua vỏ: khác hãng · bình lớn 45kg', shown: '800.000', read: () => getOrderStore().config.shellPricing.buyback.KHAC_HANG.LON, next: '1050000', saved: 1_050_000 },
]

describe('Cài đặt · bảng giá vỏ 8 ô', () => {
  it('hiển thị đủ 8 ô đúng giá mặc định', async () => {
    mount('/settings?tab=parameters')
    await screen.findByLabelText(CELLS[0].label, undefined, wait)
    for (const cell of CELLS) expect((screen.getByLabelText(cell.label) as HTMLInputElement).value).toBe(cell.shown)
    expect(CELLS).toHaveLength(8)
  })

  it('sửa và lưu được từng ô độc lập, ghi vào cùng kho cấu hình mà Order Core dùng', async () => {
    const user = userEvent.setup()
    for (const [index, cell] of CELLS.entries()) {
      cleanup()
      mount('/settings?tab=parameters')
      const input = (await screen.findByLabelText(cell.label, undefined, wait)) as HTMLInputElement
      const before = CELLS.map((item) => item.read())
      await user.clear(input)
      await user.type(input, cell.next)
      await user.click(screen.getByRole('button', { name: 'Lưu thay đổi' }))
      const dialog = await screen.findByRole('dialog')
      // Hộp xác nhận chỉ liệt kê đúng ô đã đổi.
      expect(within(dialog).getAllByRole('listitem')).toHaveLength(1)
      await user.click(within(dialog).getByRole('button', { name: 'Lưu thông số' }))
      await screen.findByText(/Đã lưu thông số hệ thống lúc/, undefined, wait)
      expect(cell.read()).toBe(cell.saved)
      // Các ô còn lại không bị đổi.
      CELLS.forEach((other, i) => { if (i !== index) expect(other.read()).toBe(before[i]) })
      resetOrderStore()
    }
  }, 60_000)

  it('Settings đọc/ghi đúng kho Order Core, không giữ bản sao riêng', async () => {
    const current = await settingsService.getSystemParameters()
    expect(current.shellPricing).toEqual(getOrderStore().config.shellPricing)
    const next: SystemParameters = { ...current, shellPricing: { ...current.shellPricing, salePrice: { NHO: 300_000, LON: 310_000 } } }
    await settingsService.saveSystemParameters(next)
    expect(getOrderStore().config.shellPricing.salePrice).toEqual({ NHO: 300_000, LON: 310_000 })
  })

  it('đổi giá chỉ áp dụng cho đơn mới: tiền vỏ đã chụp trên đơn cũ không bị tính lại', async () => {
    const existing = getMockOrderSnapshot().filter((order) => order.lines.some((line) => line.shell))
    expect(existing.length).toBeGreaterThan(0)
    const before = existing.map((order) => ({ id: order.id, total: order.totalAmount, charge: order.shellChargeAmount, perUnit: order.lines.map((line) => line.shell?.chargePerUnit) }))
    const current = await settingsService.getSystemParameters()
    await settingsService.saveSystemParameters({ ...current, shellPricing: { ...current.shellPricing, salePrice: { NHO: 400_000, LON: 400_000 } } })
    for (const item of before) {
      const order = getMockOrderSnapshot().find((candidate) => candidate.id === item.id)!
      expect({ total: order.totalAmount, charge: order.shellChargeAmount, perUnit: order.lines.map((line) => line.shell?.chargePerUnit) }).toEqual({ total: item.total, charge: item.charge, perUnit: item.perUnit })
    }
    // Đơn nháp tạo SAU khi đổi giá dùng giá vỏ mới.
    const draft = createDraftOrder(getOrderStore(), { customerId: 'c-quan-sau', lines: [{ productId: 'p-gas12-hp', quantity: 1 }] })
    expect(draft.lines.find((line) => line.shell)?.shell?.chargePerUnit).toBe(400_000)
  })

  it('validation từng ô: bắt buộc, nguyên, không âm; báo lỗi đúng khóa ô', () => {
    const base = getOrderStore().config.shellPricing
    const draft = (patch: (value: SystemParameters['shellPricing']) => void): SystemParameters => {
      const shellPricing = structuredClone(base) as SystemParameters['shellPricing']
      patch(shellPricing)
      return { shellPricing, defaultDebtLimit: 1, defaultDebtCycleDays: 30, debtReminderDays: 2, minStockByCategory: [] }
    }
    expect(validateSystemParameters(draft(() => {}))).toEqual({})
    expect(Object.keys(validateSystemParameters(draft((value) => { value.salePrice.LON = null })))).toEqual([salePriceKey('LON')])
    expect(Object.keys(validateSystemParameters(draft((value) => { value.buyback.KHAC_HANG.NHO = -1 })))).toEqual([buybackPriceKey('KHAC_HANG', 'NHO')])
    expect(Object.keys(validateSystemParameters(draft((value) => { value.buyback.CUNG_HANG_CU.LON = 1.5 })))).toEqual([buybackPriceKey('CUNG_HANG_CU', 'LON')])
    expect(validateSystemParameters(draft((value) => { value.salePrice.NHO = 0 }))).toEqual({})
  })

  it('dịch vụ lưu từ chối giá vỏ âm hoặc lẻ, không ghi gì vào kho', async () => {
    const current = await settingsService.getSystemParameters()
    const bad: SystemParameters = { ...current, shellPricing: { ...current.shellPricing, salePrice: { NHO: -5, LON: 250_000.5 } } }
    await expect(settingsService.saveSystemParameters(bad)).rejects.toMatchObject({ code: 'VALIDATION_ERROR' })
    expect(getOrderStore().config.shellPricing.salePrice).toEqual({ NHO: 250_000, LON: 1_500_000 })
  })

  it('không còn trường tiền cọc vỏ cho đơn mới', async () => {
    mount('/settings?tab=parameters')
    await screen.findByLabelText(CELLS[0].label, undefined, wait)
    expect(screen.queryByLabelText(/cọc/i)).toBeNull()
  })
})

describe('Cài đặt · danh mục hình thức thanh toán', () => {
  it('Chuyển khoản bị khóa: mặc định ngừng dùng, không bật lại, không thêm mới; vẫn còn ít nhất một hình thức đang dùng', async () => {
    const { editable } = await settingsService.getCatalogs()
    const transfer = editable.paymentMethods.find((method) => method.name === 'Chuyển khoản')!
    expect(transfer).toMatchObject({ active: false, locked: true })
    expect(validateCatalogs(editable)).toEqual({})
    expect(validateCatalogs({ ...editable, paymentMethods: editable.paymentMethods.map((method) => (method.locked ? { ...method, active: true } : method)) })).toHaveProperty(`payment:${transfer.id}`)
    for (const name of ['Chuyển khoản', 'chuyen khoan', ' CHUYỂN  KHOẢN ']) expect(isBankTransferName(name)).toBe(true)
    const added = { ...editable, paymentMethods: [...editable.paymentMethods, { id: 'new-1', name: 'chuyển khoản', active: true }] }
    expect(validateCatalogs(added)).toHaveProperty('payment:new-1')
    // Dù client cố bật lại, dịch vụ vẫn giữ khóa (không xóa dòng lịch sử).
    const saved = await settingsService.saveCatalogs({ ...editable, paymentMethods: editable.paymentMethods.map((method) => (method.locked ? { ...method, active: true } : method)) })
    expect(saved.editable.paymentMethods.find((method) => method.id === transfer.id)).toMatchObject({ active: false, locked: true })
  })

  it('chỉ có Chuyển khoản đang bật thì không qua được rule "cần ít nhất một hình thức đang dùng"', async () => {
    const { editable } = await settingsService.getCatalogs()
    const onlyTransfer = editable.paymentMethods.map((method) => (method.locked ? method : { ...method, active: false }))
    expect(validateCatalogs({ ...editable, paymentMethods: onlyTransfer })).toHaveProperty('paymentMethods')
  })

  it('không còn danh mục Trạng thái vỏ (Chưa thu hồi / Đã thu hồi)', async () => {
    mount('/settings?tab=catalogs')
    await screen.findByText('Hình thức thanh toán', undefined, wait)
    expect(screen.queryByText(/Trạng thái vỏ|Chưa thu hồi|Đã thu hồi/)).toBeNull()
    expect((await settingsService.getCatalogs()).readonly).not.toHaveProperty('containerStatuses')
  })
})

describe('Cài đặt · danh sách người giao hàng', () => {
  it('tab quản lý DeliveryPerson: thêm người giao qua dịch vụ chung, không có ô tài khoản/mật khẩu/vai trò', async () => {
    const user = userEvent.setup()
    mount('/settings?tab=delivery')
    await screen.findByText('Phạm Văn Tài', undefined, wait)
    await user.click(screen.getByRole('button', { name: /Thêm người giao/ }))
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).queryByLabelText(/tên đăng nhập|username|mật khẩu|password|vai trò|quyền/i)).toBeNull()
    await user.click(within(dialog).getByRole('button', { name: 'Thêm người giao' }))
    expect(await within(dialog).findByText('Nhập họ tên người giao.')).toBeTruthy()
    await user.type(within(dialog).getByLabelText(/Họ tên/), 'Ngô Văn Mới')
    await user.click(within(dialog).getByRole('button', { name: 'Thêm người giao' }))
    await screen.findByText(/Đã thêm người giao Ngô Văn Mới/, undefined, wait)
    // Cùng nguồn với Danh sách đơn: nằm trong kho đơn hàng, trạng thái đang làm.
    expect(getOrderStore().deliveryPeople.find((person) => person.fullName === 'Ngô Văn Mới')).toMatchObject({ status: 'DANG_LAM' })
    expect(Object.keys(getOrderStore().deliveryPeople.at(-1)!).sort()).toEqual(['fullName', 'id', 'status'])
  })

  it('cho ngừng hoạt động có xác nhận; người nghỉ vẫn xem được ở bộ lọc Đã nghỉ', async () => {
    const user = userEvent.setup()
    mount('/settings?tab=delivery')
    await screen.findByText('Võ Minh Khoa', undefined, wait)
    await user.click(screen.getByRole('button', { name: 'Ngừng hoạt động: Võ Minh Khoa' }))
    const dialog = await screen.findByRole('dialog')
    await user.click(within(dialog).getByRole('button', { name: 'Ngừng hoạt động' }))
    await screen.findByText(/Đã cho Võ Minh Khoa ngừng hoạt động/, undefined, wait)
    expect(getOrderStore().deliveryPeople.find((person) => person.id === 'u-ship-khoa')?.status).toBe('DA_NGHI')
    await waitFor(() => expect(screen.queryByText('Võ Minh Khoa')).toBeNull())
    await user.click(screen.getByRole('button', { name: /Đã nghỉ/ }))
    expect(await screen.findByText('Võ Minh Khoa')).toBeTruthy()
  })

  it('người giao ngừng hoạt động không được gán cho đơn mới nhưng đơn cũ giữ nguyên tên', async () => {
    const draft = createDraftOrder(getOrderStore(), { customerId: 'c-quan-sau', lines: [{ productId: 'p-gas12-hp', quantity: 1 }] })
    await mockOrderService.assignShipper(draft.id, { shipperId: 'u-ship-tai' }, manager)
    await deliveryPersonService.setStatus('u-ship-tai', 'DA_NGHI')
    // Danh sách chọn gán chỉ còn người đang làm; danh sách đầy đủ vẫn có người đã nghỉ.
    expect((await deliveryPersonService.list({ activeOnly: true })).map((person) => person.id)).not.toContain('u-ship-tai')
    expect((await deliveryPersonService.list()).map((person) => person.id)).toContain('u-ship-tai')
    // Đơn đã gán trước đó vẫn giữ tên người giao đã chụp.
    expect(getMockOrderSnapshot().find((order) => order.id === draft.id)?.shipper).toEqual({ id: 'u-ship-tai', fullName: 'Phạm Văn Tài' })
    // Gán người đã nghỉ cho đơn mới bị từ chối.
    const other = createDraftOrder(getOrderStore(), { customerId: 'c-quan-sau', lines: [{ productId: 'p-gas12-hp', quantity: 1 }] })
    await expect(mockOrderService.assignShipper(other.id, { shipperId: 'u-ship-tai' }, manager)).rejects.toMatchObject({ code: 'VALIDATION_ERROR' })
  })

  it('validate thông tin người giao', () => {
    expect(validateDeliveryPerson({ fullName: '  ', phone: '' })).toHaveProperty('fullName')
    expect(validateDeliveryPerson({ fullName: 'A', phone: '12' })).toHaveProperty('phone')
    expect(validateDeliveryPerson({ fullName: 'A', phone: '0901 234 567' })).toEqual({})
    expect(validateDeliveryPerson({ fullName: 'A', phone: '' })).toEqual({})
  })
})
