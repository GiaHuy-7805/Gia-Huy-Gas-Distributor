import { describe, expect, it } from 'vitest'
import { debtOf, orderTotalOf, paymentStatusOf } from './orderAmounts'
import { buildShellConfirmation, categoryToShellSize, DEFAULT_SHELL_PRICING, shellChargeForLine, shellQuantityOf, sumAdjustments } from './shellPricing'

const by = { id: 'u-manager', fullName: 'Quản lý' }
const ctx = { orderId: 'o1', shellQuantity: 2, shellChargeAmount: 500_000, pricing: DEFAULT_SHELL_PRICING, now: '2026-12-16T03:00:00.000Z', by }

describe('bảng giá vỏ mặc định', () => {
  it('giá vỏ bán 250.000đ cho cả hai loại bình; 12kg là bình nhỏ, 45kg là bình lớn', () => {
    expect(DEFAULT_SHELL_PRICING.salePrice).toEqual({ NHO: 250_000, LON: 250_000 })
    expect(categoryToShellSize('GAS_NHO')).toBe('NHO')
    expect(categoryToShellSize('GAS_LON')).toBe('LON')
    expect(categoryToShellSize('GAO')).toBeNull()
  })

  it('giá thu mua theo tình trạng vỏ khớp bảng đã chốt', () => {
    const { buyback } = DEFAULT_SHELL_PRICING
    expect(buyback.CUNG_HANG_MOI).toEqual({ NHO: 150_000, LON: 1_500_000 })
    expect(buyback.CUNG_HANG_CU).toEqual({ NHO: 120_000, LON: 1_200_000 })
    expect(buyback.KHAC_HANG).toEqual({ NHO: 100_000, LON: 1_000_000 })
  })

  it('tiền vỏ tính sẵn = số bình × giá vỏ; hàng không vỏ hoặc số lượng sai thì bằng 0', () => {
    expect(shellChargeForLine(DEFAULT_SHELL_PRICING, 'NHO', 3)).toBe(750_000)
    expect(shellChargeForLine(DEFAULT_SHELL_PRICING, null, 3)).toBe(0)
    expect(shellChargeForLine(DEFAULT_SHELL_PRICING, 'NHO', 0)).toBe(0)
    expect(shellQuantityOf([{ shell: { size: 'NHO', chargePerUnit: 250_000 }, quantity: 2 }, { shell: null, quantity: 5 }])).toBe(2)
  })
})

describe('xác nhận vỏ', () => {
  it('đã thu: bỏ toàn bộ tiền vỏ tính sẵn', () => {
    const result = buildShellConfirmation({ status: 'DA_THU' }, ctx)
    expect(result.ok && sumAdjustments(result.adjustments)).toBe(-500_000)
  })

  it('mượn vỏ: chỉ ghi nhận nợ vỏ, không đổi tiền đơn', () => {
    const result = buildShellConfirmation({ status: 'MUON_VO' }, ctx)
    expect(result.ok && result.adjustments).toEqual([])
    expect(result.ok && result.state.status).toBe('MUON_VO')
  })

  it('thu vỏ mới: ví dụ đơn 460.000đ, vỏ khác hãng bình 12kg thì còn 360.000đ', () => {
    const result = buildShellConfirmation({ status: 'THU_VO_MOI', buybacks: [{ size: 'NHO', condition: 'KHAC_HANG', quantity: 1 }] }, { ...ctx, shellChargeAmount: 0 })
    if (!result.ok) throw new Error(result.message)
    expect(orderTotalOf({ goodsAmount: 460_000, shellChargeAmount: 0, shellAdjustments: result.adjustments })).toBe(360_000)
    expect(result.state.buybacks[0]?.unitPrice).toBe(100_000)
  })

  it('thu vỏ mới: từ chối khi không chọn vỏ hoặc số lượng không hợp lệ', () => {
    expect(buildShellConfirmation({ status: 'THU_VO_MOI', buybacks: [] }, ctx).ok).toBe(false)
    expect(buildShellConfirmation({ status: 'THU_VO_MOI', buybacks: [{ size: 'LON', condition: 'CUNG_HANG_MOI', quantity: 0 }] }, ctx).ok).toBe(false)
  })
})

describe('trạng thái thanh toán và công nợ', () => {
  it('mặc định chưa thanh toán và chưa phải nợ cho tới khi quản lý xác nhận tiền', () => {
    expect(paymentStatusOf('NHAP', 460_000, 0)).toBe('CHUA_THANH_TOAN')
    expect(debtOf('NHAP', 460_000, 0, null)).toBe(0)
  })

  it('xác nhận 0đ thì khách nợ toàn bộ; trả một phần thì nợ phần còn lại; đủ thì không nợ', () => {
    expect(debtOf('NHAP', 460_000, 0, 'x')).toBe(460_000)
    expect(paymentStatusOf('NHAP', 460_000, 200_000)).toBe('TRA_MOT_PHAN')
    expect(debtOf('NHAP', 460_000, 200_000, 'x')).toBe(260_000)
    expect(paymentStatusOf('NHAP', 460_000, 460_000)).toBe('DA_THANH_TOAN')
    expect(debtOf('NHAP', 460_000, 460_000, 'x')).toBe(0)
  })

  it('đơn hủy không có trạng thái thanh toán và không còn nợ', () => {
    expect(paymentStatusOf('HUY', 460_000, 0)).toBeNull()
    expect(debtOf('HUY', 460_000, 0, 'x')).toBe(0)
  })
})
