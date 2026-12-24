import { describe, expect, it } from 'vitest'
import type { Customer, DraftLine, OrderConfig, Product } from '../types'
import { initialDraft } from '../hooks/orderDraftReducer'
import { calculatePreview, validateOrder } from './calculator'
import { resolveAppliedPrice } from './pricing'
import { DEFAULT_SHELL_PRICING } from './shellPricing'
import { buildCreateRequest } from './submitRequest'

const config: OrderConfig = { shellPricing: DEFAULT_SHELL_PRICING }
const gas12: Product = { id: 'p-gas12', code: 'G12', name: 'Gas 12kg', brand: 'A', category: 'GAS_NHO', unit: 'bình', defaultPrice: 450_000, hasContainer: true, stockFull: 10, stockEmpty: 4 }
const gas45: Product = { ...gas12, id: 'p-gas45', code: 'G45', name: 'Gas 45kg', category: 'GAS_LON', defaultPrice: 1_650_000 }
const rice: Product = { id: 'p-rice', code: 'R5', name: 'Gạo 5kg', brand: 'B', category: 'GAO', unit: 'túi', defaultPrice: 120_000, hasContainer: false, stockFull: 5, stockEmpty: null }
const customer: Customer = {
  id: 'c1', code: 'KH1', name: 'Khách', phone: '0900000000', group: 'LE', isNew: false,
  allowCredit: false, creditLimit: 0, currentDebt: 5_000_000, borrowedContainers: 0, depositHeld: 0, negotiatedPrices: [],
}
const line = (product: Product, quantity = 1, key = product.id): DraftLine => ({ key, product, quantity })
const withShell = (product: Product, quantity = 1): DraftLine => ({ ...line(product, quantity), shellCount: quantity })
const input = (lines: DraftLine[], extra: Partial<Customer> = {}) => ({ customer: { ...customer, ...extra }, lines, config, dateKey: '2026-12-09' })

describe('tiền đơn nháp = gas + giá vỏ bán × số lượng', () => {
  it('bình nhỏ 12kg và bình lớn 45kg cộng 250.000đ / 1.500.000đ mỗi vỏ, nhân đúng số lượng', () => {
    const small = calculatePreview(input([withShell(gas12, 3)]))
    expect(small.shellChargeTotal).toBe(750_000)
    expect(small.goodsTotal).toBe(1_350_000)
    expect(small.grandTotal).toBe(2_100_000)
    const large = calculatePreview(input([withShell(gas45, 2)]))
    expect(large.shellChargeTotal).toBe(3_000_000)
    expect(large.lines[0]?.shellSize).toBe('LON')
  })
  it('giá vỏ lấy từ cấu hình, sửa độc lập từng cỡ', () => {
    const custom: OrderConfig = { shellPricing: { ...DEFAULT_SHELL_PRICING, salePrice: { NHO: 200_000, LON: 300_000 } } }
    const preview = calculatePreview({ ...input([withShell(gas12), withShell(gas45)]), config: custom })
    expect(preview.shellChargeTotal).toBe(500_000)
  })
  it('hàng không có vỏ không cộng tiền vỏ', () => {
    const preview = calculatePreview(input([line(rice, 3)]))
    expect(preview.shellChargeTotal).toBe(0)
    expect(preview.shellQuantity).toBe(0)
    expect(preview.grandTotal).toBe(360_000)
  })
})

describe('giá thỏa thuận', () => {
  const quan: Customer = { ...customer, group: 'QUAN', negotiatedPrices: [{ productId: gas12.id, price: 420_000, validFrom: '2026-01-01', validTo: '2026-12-31' }] }
  it('dùng giá thỏa thuận còn hiệu lực, hết hạn thì về giá mặc định', () => {
    expect(resolveAppliedPrice(quan, gas12, '2026-12-09')).toMatchObject({ unitPrice: 420_000, source: 'NEGOTIATED' })
    expect(resolveAppliedPrice(quan, gas12, '2027-01-01')).toMatchObject({ unitPrice: 450_000, negotiatedSkipped: 'EXPIRED' })
  })
})

describe('kiểm tra form tạo đơn nháp', () => {
  it('KHÔNG chặn vì hạn mức nợ: khách không cho nợ, đang nợ nhiều vẫn tạo được', () => {
    const result = validateOrder(input([line(gas12)], { allowCredit: false, creditLimit: 0, currentDebt: 99_000_000 }))
    expect(result.issues).toEqual([])
    expect(result.canSubmit).toBe(true)
  })
  it('không yêu cầu người giao, thanh toán hay tình huống vỏ', () => {
    expect(validateOrder(input([line(gas12)])).canSubmit).toBe(true)
  })
  it('chặn thiếu khách/hàng, số lượng sai và vượt tồn (cộng dồn các dòng cùng sản phẩm)', () => {
    expect(validateOrder({ ...input([]), customer: null }).issues.map((i) => i.code)).toEqual(expect.arrayContaining(['NO_CUSTOMER', 'NO_LINES']))
    expect(validateOrder(input([line(gas12, 0)])).issues.map((i) => i.code)).toContain('INVALID_QUANTITY')
    const over = validateOrder(input([line(gas12, 6, 'a'), line(gas12, 5, 'b')]))
    expect(over.issues.filter((i) => i.code === 'INSUFFICIENT_STOCK')).toHaveLength(1)
    expect(validateOrder(input([line(gas12, 10)])).canSubmit).toBe(true)
  })
})

describe('payload tạo đơn mới', () => {
  it('gồm khách, hàng/số lượng, vỏ kèm theo, nhận hàng, người giao (chỉ khi giao) và ghi chú; không có V1–V4, thanh toán, giá', () => {
    const request = buildCreateRequest({ ...initialDraft, customer, lines: [{ ...line(gas12, 2), shellCount: 1 }], deliveryMode: 'DELIVERY', shipperId: 'u-ship-tai', note: ' giao sớm ' })
    expect(request).toEqual({ customerId: 'c1', deliveryMode: 'DELIVERY', lines: [{ productId: 'p-gas12', quantity: 2, shellCount: 1 }], note: 'giao sớm', shipperId: 'u-ship-tai' })
    expect(JSON.stringify(request)).not.toMatch(/situation|V[1-4]|payment|price|total|credit/i)
  })

  it('tại quầy thì không gửi người giao; vỏ kèm theo mặc định 0', () => {
    const request = buildCreateRequest({ ...initialDraft, customer, lines: [line(gas12, 2)], shipperId: 'u-ship-tai' })
    expect(request.shipperId).toBeNull()
    expect(request.lines[0]?.shellCount).toBe(0)
  })

  it('tiền vỏ trên bản xem trước chỉ tính cho số vỏ kèm theo', () => {
    const preview = (shellCount?: number) => calculatePreview({ customer, lines: [{ ...line(gas12, 2), shellCount }], config, dateKey: '2026-12-22' })
    expect(preview(0).shellChargeTotal).toBe(0)
    expect(preview(1).shellChargeTotal).toBe(250_000)
    expect(preview(undefined).shellChargeTotal).toBe(0)
  })
})
