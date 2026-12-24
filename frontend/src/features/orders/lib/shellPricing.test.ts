import { describe, expect, it } from 'vitest'
import { debtOf, orderTotalOf, paymentStatusOf, rawOrderTotalOf, storePayoutOf } from './orderAmounts'
import { buildShellConfirmation, categoryToShellSize, DEFAULT_SHELL_PRICING, shellChargeForLine, shellQuantityOf, sumAdjustments } from './shellPricing'

const by = { id: 'u-manager', fullName: 'Quản lý' }

describe('bảng giá vỏ mặc định', () => {
  it('giá vỏ bán 250.000đ (12kg), 1.500.000đ (45kg); 12kg là bình nhỏ, 45kg là bình lớn', () => {
    expect(DEFAULT_SHELL_PRICING.salePrice).toEqual({ NHO: 250_000, LON: 1_500_000 })
    expect(categoryToShellSize('GAS_NHO')).toBe('NHO')
    expect(categoryToShellSize('GAS_LON')).toBe('LON')
    expect(categoryToShellSize('GAO')).toBeNull()
  })

  it('giá thu mua theo tình trạng vỏ khớp bảng đã chốt', () => {
    const { buyback } = DEFAULT_SHELL_PRICING
    expect(buyback.CUNG_HANG_MOI).toEqual({ NHO: 150_000, LON: 1_200_000 })
    expect(buyback.CUNG_HANG_CU).toEqual({ NHO: 120_000, LON: 1_000_000 })
    expect(buyback.KHAC_HANG).toEqual({ NHO: 100_000, LON: 800_000 })
  })

  it('tiền vỏ tính sẵn = số bình × giá vỏ; hàng không vỏ hoặc số lượng sai thì bằng 0', () => {
    expect(shellChargeForLine(DEFAULT_SHELL_PRICING, 'NHO', 3)).toBe(750_000)
    expect(shellChargeForLine(DEFAULT_SHELL_PRICING, null, 3)).toBe(0)
    expect(shellChargeForLine(DEFAULT_SHELL_PRICING, 'NHO', 0)).toBe(0)
    expect(shellQuantityOf([{ shell: { size: 'NHO', chargePerUnit: 250_000 }, quantity: 2 }, { shell: null, quantity: 5 }])).toBe(2)
  })
})

const line = (size: 'NHO' | 'LON', quantity: number) => ({ shell: { size, chargePerUnit: 250_000 }, quantity })
const ctx = (lines: ReturnType<typeof line>[], group: 'LE' | 'QUAN' = 'QUAN') => ({ orderId: 'o1', lines, pricing: DEFAULT_SHELL_PRICING, customerGroup: group, now: '2026-12-16T03:00:00.000Z', by })
const alloc = (size: 'NHO' | 'LON', buy: number, exchange: number, borrow: number) => ({ size, buy, exchange, borrow })

describe('xác nhận vỏ: chia mua + đổi + mượn = số bình đặt', () => {
  it('mua hết (mặc định): giữ tiền vỏ, không điều chỉnh', () => {
    const lines = [line('NHO', 2)]
    const r = buildShellConfirmation({ allocations: [alloc('NHO', 2, 0, 0)], buybacks: [] }, ctx(lines))
    expect(r.ok && r.adjustments).toEqual([])
    expect(r.ok && r.state.status).toBe('MUA_VO')
  })
  it('2 bình: mua 1, đổi 1 → bỏ tiền vỏ của 1 bình', () => {
    const r = buildShellConfirmation({ allocations: [alloc('NHO', 1, 1, 0)], buybacks: [] }, ctx([line('NHO', 2)]))
    expect(r.ok && sumAdjustments(r.adjustments)).toBe(-250_000)
    expect(r.ok && r.state.status).toBe('DA_THU')
  })
  it('từ chối khi tổng chia khác số bình đặt', () => {
    expect(buildShellConfirmation({ allocations: [alloc('NHO', 1, 0, 0)], buybacks: [] }, ctx([line('NHO', 2)])).ok).toBe(false)
    expect(buildShellConfirmation({ allocations: [alloc('NHO', 2, 1, 0)], buybacks: [] }, ctx([line('NHO', 2)])).ok).toBe(false)
  })
  it('mượn vỏ chỉ khách quán: bỏ tiền vỏ, ghi nợ số vỏ', () => {
    const r = buildShellConfirmation({ allocations: [alloc('NHO', 0, 0, 2)], buybacks: [] }, ctx([line('NHO', 2)]))
    expect(r.ok && r.state.borrowedQuantity).toBe(2)
    expect(r.ok && sumAdjustments(r.adjustments)).toBe(-500_000)
    expect(buildShellConfirmation({ allocations: [alloc('NHO', 0, 0, 2)], buybacks: [] }, ctx([line('NHO', 2)], 'LE')).ok).toBe(false)
  })
  it('1 bình: đổi 1 vỏ, bán thêm 1 vỏ 12kg khác hãng (-100.000đ)', () => {
    const r = buildShellConfirmation({ allocations: [alloc('NHO', 0, 1, 0)], buybacks: [{ size: 'NHO', condition: 'KHAC_HANG', quantity: 1 }] }, ctx([line('NHO', 1)]))
    if (!r.ok) throw new Error(r.message)
    expect(sumAdjustments(r.adjustments)).toBe(-350_000)
    expect(r.state.buybacks[0]?.unitPrice).toBe(100_000)
    expect(r.baseAdjustmentTotal).toBe(-250_000)
  })
  it('ví dụ đơn 460.000đ, thu một vỏ 12kg khác hãng giá 100.000đ → còn 360.000đ', () => {
    const r = buildShellConfirmation({ allocations: [], buybacks: [{ size: 'NHO', condition: 'KHAC_HANG', quantity: 1 }] }, ctx([line('NHO', 1)]))
    // đơn chỉ có 1 bình 12kg nên phải có allocations; dùng mua hết
    expect(r.ok).toBe(false)
    const ok = buildShellConfirmation({ allocations: [alloc('NHO', 1, 0, 0)], buybacks: [{ size: 'NHO', condition: 'KHAC_HANG', quantity: 1 }] }, ctx([line('NHO', 1)]))
    if (!ok.ok) throw new Error(ok.message)
    expect(orderTotalOf({ goodsAmount: 210_000, shellChargeAmount: 250_000, shellAdjustments: ok.adjustments })).toBe(360_000)
  })
  it('vỏ dư không giới hạn theo số bình đặt (đặt 1 bán lại 3) nhưng phải cùng loại bình trong đơn', () => {
    const lines = [line('NHO', 1)]
    expect(buildShellConfirmation({ allocations: [alloc('NHO', 1, 0, 0)], buybacks: [{ size: 'NHO', condition: 'CUNG_HANG_MOI', quantity: 3 }] }, ctx(lines)).ok).toBe(true)
    const wrong = buildShellConfirmation({ allocations: [alloc('NHO', 1, 0, 0)], buybacks: [{ size: 'LON', condition: 'CUNG_HANG_MOI', quantity: 1 }] }, ctx(lines))
    expect(wrong.ok).toBe(false)
  })
  it('tiền thu mua lớn hơn số phải trả: tổng đơn về 0 và có tiền trả khách (ví dụ 460.000đ, 4 vỏ × 150.000đ)', () => {
    const adjustments = [{ amount: -600_000 }] as never
    const parts = { goodsAmount: 460_000, shellChargeAmount: 0, shellAdjustments: adjustments }
    expect(rawOrderTotalOf(parts)).toBe(-140_000)
    expect(orderTotalOf(parts)).toBe(0)
    expect(storePayoutOf(parts, 0)).toBe(140_000)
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
