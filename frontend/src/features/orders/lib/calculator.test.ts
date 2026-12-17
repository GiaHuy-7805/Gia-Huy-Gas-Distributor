import { describe, expect, it } from 'vitest'
import type { Customer, DraftLine, OrderConfig, Product } from '../types'
import {
  calculatePreview,
  evaluateCredit,
  getDepositPerUnit,
  isCreditApprovalValid,
  projectCustomerAfter,
  validateOrder,
  type ValidationInput,
} from './calculator'
import { resolveAppliedPrice } from './pricing'
import { DEFAULT_SHELL_PRICING } from './shellPricing'
import {
  describeSituationEffect,
  getDefaultSituation,
  getSituationEffect,
  getSituationMismatchWarning,
} from './situations'

const config: OrderConfig = {
  paymentMethods: [
    { code: 'TIEN_MAT', label: 'Tiền mặt' },
    { code: 'CHUYEN_KHOAN', label: 'Chuyển khoản' },
  ],
  containerDepositByCategory: { GAS_LON: 1_000_000, GAS_NHO: 500_000 },
  shellPricing: DEFAULT_SHELL_PRICING,
}

const gas12: Product = {
  id: 'p-gas12', code: 'G12', name: 'Gas 12kg', brand: 'A', category: 'GAS_LON', unit: 'bình',
  defaultPrice: 450_000, hasContainer: true, stockFull: 10, stockEmpty: 4,
}
const rice: Product = {
  id: 'p-rice', code: 'R5', name: 'Gạo 5kg', brand: 'B', category: 'GAO', unit: 'túi',
  defaultPrice: 120_000, hasContainer: false, stockFull: 5, stockEmpty: null,
}

const baseCustomer: Customer = {
  id: 'c1', code: 'KH1', name: 'Khách', phone: '0900000000', group: 'LE', isNew: false,
  allowCredit: true, creditLimit: 1_000_000, currentDebt: 0, borrowedContainers: 0, depositHeld: 0,
  negotiatedPrices: [],
}

const line = (product: Product, overrides: Partial<DraftLine> = {}): DraftLine => ({
  key: `${product.id}-${overrides.situation ?? 'x'}`,
  product,
  quantity: 1,
  situation: product.hasContainer ? 'V1' : null,
  customerContainer: 'USABLE',
  note: '',
  ...overrides,
})

const input = (overrides: Partial<ValidationInput> = {}): ValidationInput => ({
  customer: baseCustomer,
  lines: [line(gas12)],
  config,
  payment: { mode: 'FULL' },
  dateKey: '2026-12-09',
  deliveryMode: 'PICKUP',
  shipperId: null,
  paymentMethodCode: 'TIEN_MAT',
  creditApproval: null,
  ...overrides,
})

describe('V1–V4: tác động tiền và vỏ', () => {
  it('V1 đổi vỏ: thu giá gas, nhận vỏ rỗng, không cọc', () => {
    expect(getSituationEffect('V1', 2, 1_000_000)).toEqual({ emptiesReceived: 2, containerDebtDelta: 0, deposit: 0 })
    const p = calculatePreview(input({ lines: [line(gas12, { situation: 'V1', quantity: 2 })] }))
    expect(p.goodsTotal).toBe(900_000)
    expect(p.depositTotal).toBe(0)
    expect(p.emptiesReceived).toBe(2)
    expect(p.containerDebtDelta).toBe(0)
  })

  it('V2 mượn vỏ: thu giá gas, khách nợ vỏ +qty, không cọc', () => {
    const p = calculatePreview(input({ lines: [line(gas12, { situation: 'V2', quantity: 2 })] }))
    expect(p.grandTotal).toBe(900_000)
    expect(p.containerDebtDelta).toBe(2)
    expect(p.emptiesReceived).toBe(0)
  })

  it('V3 khách mới chưa có vỏ: giá gas + cọc; cọc không phải doanh thu', () => {
    const p = calculatePreview(input({ lines: [line(gas12, { situation: 'V3', quantity: 2 })] }))
    expect(p.goodsTotal).toBe(900_000) // doanh thu
    expect(p.depositTotal).toBe(2_000_000) // khoản phải hoàn
    expect(p.grandTotal).toBe(2_900_000)
    expect(p.emptiesReceived).toBe(0)
  })

  it('V4 khách mới có vỏ dùng được: nhận vỏ, không cọc', () => {
    const p = calculatePreview(input({ lines: [line(gas12, { situation: 'V4' })] }))
    expect(p.depositTotal).toBe(0)
    expect(p.emptiesReceived).toBe(1)
    expect(p.grandTotal).toBe(450_000)
  })

  it('sản phẩm không có vỏ không phát sinh vỏ/cọc', () => {
    const p = calculatePreview(input({ lines: [line(rice, { quantity: 3 })] }))
    expect(p.grandTotal).toBe(360_000)
    expect(p.emptiesReceived + p.containerDebtDelta + p.depositTotal).toBe(0)
    expect(getDepositPerUnit(rice, config)).toBe(0)
  })

  it('mô tả tình huống nêu đúng tiền/vỏ', () => {
    expect(describeSituationEffect('V3', 1, 1_000_000).join(' ')).toMatch(/cọc vỏ 1\.000\.000đ.*không tính vào doanh thu/)
    expect(describeSituationEffect('V2', 3, 0).join(' ')).toMatch(/nợ vỏ \+3/)
    expect(describeSituationEffect('V1', 2, 0).join(' ')).toMatch(/vỏ rỗng \+2/)
    expect(describeSituationEffect('V4', 2, 0).join(' ')).toMatch(/không cọc/)
  })

  it('gợi ý mặc định theo khách mới/cũ và cảnh báo lệch', () => {
    expect(getDefaultSituation({ isNew: true })).toBe('V3')
    expect(getDefaultSituation({ isNew: false })).toBe('V1')
    expect(getSituationMismatchWarning('V1', { isNew: true })).toMatch(/Khách mới/)
    expect(getSituationMismatchWarning('V4', { isNew: false })).toMatch(/khách mới/)
    expect(getSituationMismatchWarning('V2', { isNew: true })).toBeNull()
  })

  it('V4 có vỏ hỏng/chưa mang theo bị chặn, chuyển V3 thì hết chặn', () => {
    const newCustomer = { ...baseCustomer, isNew: true }
    const bad = validateOrder(input({ customer: newCustomer, lines: [line(gas12, { situation: 'V4', customerContainer: 'DEFECTIVE' })] }))
    expect(bad.issues.map((i) => i.code)).toContain('CONTAINER_NOT_ACCEPTED')
    const fixed = validateOrder(input({ customer: newCustomer, lines: [line(gas12, { situation: 'V3' })], payment: { mode: 'FULL' } }))
    expect(fixed.issues).toHaveLength(0)
  })
})

describe('Giá: thỏa thuận ưu tiên giá mặc định, chụp theo ngày hiệu lực', () => {
  const quan: Customer = {
    ...baseCustomer, group: 'QUAN',
    negotiatedPrices: [{ productId: gas12.id, price: 420_000, validFrom: '2026-01-01', validTo: '2026-12-31' }],
  }
  it('dùng giá thỏa thuận còn hiệu lực', () => {
    const price = resolveAppliedPrice(quan, gas12, '2026-12-09')
    expect(price).toMatchObject({ unitPrice: 420_000, source: 'NEGOTIATED', validTo: '2026-12-31' })
  })
  it('hết hạn hoặc chưa bắt đầu thì về giá mặc định và báo lý do', () => {
    expect(resolveAppliedPrice(quan, gas12, '2027-01-01')).toMatchObject({ unitPrice: 450_000, source: 'DEFAULT', negotiatedSkipped: 'EXPIRED' })
    expect(resolveAppliedPrice(quan, gas12, '2025-12-31')).toMatchObject({ source: 'DEFAULT', negotiatedSkipped: 'NOT_STARTED' })
  })
  it('khách LE không có giá thỏa thuận dùng giá mặc định', () => {
    expect(resolveAppliedPrice(baseCustomer, gas12, '2026-12-09')).toMatchObject({ unitPrice: 450_000, source: 'DEFAULT' })
  })
  it('giá thỏa thuận làm thay đổi tổng preview', () => {
    const p = calculatePreview(input({ customer: quan, lines: [line(gas12, { quantity: 2 })] }))
    expect(p.goodsTotal).toBe(840_000)
  })
})

describe('Thanh toán và công nợ', () => {
  it('trả đủ: nợ 0', () => {
    const r = validateOrder(input())
    expect(r.preview.paid).toBe(450_000)
    expect(r.preview.debt).toBe(0)
    expect(r.credit.status).toBe('NONE')
    expect(r.canSubmit).toBe(true)
  })

  it('trả một phần: phần còn lại ghi nợ, trong hạn mức', () => {
    const r = validateOrder(input({ payment: { mode: 'CUSTOM', amount: 200_000 } }))
    expect(r.preview.debt).toBe(250_000)
    expect(r.credit.status).toBe('OK')
    expect(r.canSubmit).toBe(true)
  })

  it('ghi nợ toàn bộ khi khách được phép nợ và còn hạn mức', () => {
    const r = validateOrder(input({ payment: { mode: 'CUSTOM', amount: 0 }, paymentMethodCode: null }))
    expect(r.preview.debt).toBe(450_000)
    expect(r.canSubmit).toBe(true)
  })

  it('khách không được phép nợ bị chặn khi còn nợ', () => {
    const r = validateOrder(input({ customer: { ...baseCustomer, allowCredit: false }, payment: { mode: 'CUSTOM', amount: 100_000 } }))
    expect(r.credit.status).toBe('NOT_ALLOWED')
    expect(r.issues.map((i) => i.code)).toContain('CREDIT_NOT_ALLOWED')
    expect(r.canSubmit).toBe(false)
  })

  it('vượt hạn mức bị chặn; gợi ý số thu tối thiểu', () => {
    const customer = { ...baseCustomer, currentDebt: 800_000, creditLimit: 1_000_000 }
    const r = validateOrder(input({ customer, payment: { mode: 'CUSTOM', amount: 0 }, paymentMethodCode: null }))
    expect(r.credit).toMatchObject({ status: 'EXCEEDED', debtAfter: 1_250_000, exceededBy: 250_000, minPaymentToFit: 250_000 })
    expect(r.issues.map((i) => i.code)).toContain('CREDIT_EXCEEDED')
    // Thu đúng mức tối thiểu thì vừa hạn mức.
    const fit = validateOrder(input({ customer, payment: { mode: 'CUSTOM', amount: 250_000 } }))
    expect(fit.credit.status).toBe('OK')
    expect(fit.canSubmit).toBe(true)
  })

  it('đã duyệt vượt hạn mức thì cho qua, nhưng tăng nợ thêm phải duyệt lại', () => {
    const customer = { ...baseCustomer, currentDebt: 800_000, creditLimit: 1_000_000 }
    const approval = { approvedDebtAfter: 1_250_000, approverRole: 'MANAGER' as const, note: '' }
    const ok = validateOrder(input({ customer, payment: { mode: 'CUSTOM', amount: 0 }, paymentMethodCode: null, creditApproval: approval }))
    expect(ok.creditApproved).toBe(true)
    expect(ok.canSubmit).toBe(true)
    const more = validateOrder(input({ customer, lines: [line(gas12, { quantity: 2 })], payment: { mode: 'CUSTOM', amount: 0 }, paymentMethodCode: null, creditApproval: approval }))
    expect(more.creditApproved).toBe(false)
    expect(more.canSubmit).toBe(false)
  })

  it('thu thừa hoặc thiếu hình thức thanh toán bị chặn', () => {
    expect(validateOrder(input({ payment: { mode: 'CUSTOM', amount: 999_999 } })).issues.map((i) => i.code)).toContain('OVERPAID')
    expect(validateOrder(input({ paymentMethodCode: null })).issues.map((i) => i.code)).toContain('MISSING_PAYMENT_METHOD')
  })

  it('đã vượt hạn mức sẵn: thu đủ cũng không đủ → minPaymentToFit null', () => {
    const customer = { ...baseCustomer, currentDebt: 3_000_000, creditLimit: 1_000_000 }
    const r = evaluateCredit(customer, calculatePreview(input({ customer, payment: { mode: 'CUSTOM', amount: 0 } })))
    expect(r.status).toBe('EXCEEDED')
    expect(r.minPaymentToFit).toBeNull()
    expect(isCreditApprovalValid(null, r)).toBe(false)
  })

  it('chiếu trạng thái khách sau đơn (nợ, vỏ mượn, cọc)', () => {
    const customer = { ...baseCustomer, currentDebt: 100_000, borrowedContainers: 1, depositHeld: 1_000_000 }
    const p = calculatePreview(input({ customer, lines: [line(gas12, { situation: 'V2' }), line(gas12, { situation: 'V3', key: 'k2' })], payment: { mode: 'CUSTOM', amount: 0 } }))
    expect(projectCustomerAfter(customer, p)).toEqual({ debtAfter: 100_000 + 1_900_000, borrowedContainersAfter: 2, depositHeldAfter: 2_000_000 })
  })
})

describe('Tồn kho và giao hàng', () => {
  it('chặn vượt tồn, cộng dồn mọi dòng cùng sản phẩm', () => {
    const lines = [line(gas12, { quantity: 6, key: 'a' }), line(gas12, { quantity: 5, situation: 'V2', key: 'b' })]
    const r = validateOrder(input({ lines }))
    expect(r.issues.filter((i) => i.code === 'INSUFFICIENT_STOCK')).toHaveLength(1)
    expect(r.issues.find((i) => i.code === 'INSUFFICIENT_STOCK')?.message).toMatch(/chỉ còn 10 bình, đang chọn 11/)
  })

  it('đúng bằng tồn thì cho qua; tồn âm thì chặn', () => {
    expect(validateOrder(input({ lines: [line(gas12, { quantity: 10 })] })).canSubmit).toBe(true)
    const negative = { ...gas12, stockFull: -1 }
    expect(validateOrder(input({ lines: [line(negative)] })).issues[0]?.message).toMatch(/âm/)
  })

  it('giao tận nơi bắt buộc chọn người giao; tại quầy thì không', () => {
    expect(validateOrder(input({ deliveryMode: 'DELIVERY' })).issues.map((i) => i.code)).toContain('MISSING_SHIPPER')
    expect(validateOrder(input({ deliveryMode: 'DELIVERY', shipperId: 's1' })).canSubmit).toBe(true)
    expect(validateOrder(input({ deliveryMode: 'PICKUP' })).canSubmit).toBe(true)
  })

  it('số lượng không hợp lệ bị chặn', () => {
    expect(validateOrder(input({ lines: [line(gas12, { quantity: 0 })] })).issues.map((i) => i.code)).toContain('INVALID_QUANTITY')
    expect(validateOrder(input({ lines: [line(gas12, { quantity: 1.5 })] })).issues.map((i) => i.code)).toContain('INVALID_QUANTITY')
  })

  it('chưa có khách/dòng hàng thì không submit được', () => {
    const r = validateOrder(input({ customer: null, lines: [] }))
    expect(r.issues.map((i) => i.code)).toEqual(expect.arrayContaining(['NO_CUSTOMER', 'NO_LINES']))
  })
})

describe('Yêu cầu gửi backend', () => {
  it('không gửi đơn giá/thành tiền; chỉ gửi số đã thu', async () => {
    const { buildSubmitRequest } = await import('./submitRequest')
    const { initialDraft } = await import('../hooks/orderDraftReducer')
    const draft = { ...initialDraft, customer: baseCustomer, lines: [line(gas12, { quantity: 2, situation: 'V4', note: ' vỏ tốt ' })] }
    const preview = calculatePreview(input({ lines: draft.lines, payment: { mode: 'CUSTOM', amount: 300_000 } }))
    const request = buildSubmitRequest({ draft, paymentMethodCode: 'TIEN_MAT', preview, creditApproval: null })

    expect(request.lines[0]).toEqual({ productId: 'p-gas12', quantity: 2, containerSituation: 'V4', customerContainer: 'USABLE', note: 'vỏ tốt' })
    expect(request.payment).toEqual({ methodCode: 'TIEN_MAT', amount: 300_000 })
    expect(JSON.stringify(request)).not.toMatch(/price|total|Total|unitPrice/)
  })

  it('ghi nợ toàn bộ thì payment = null; hàng không vỏ không có tình huống', async () => {
    const { buildSubmitRequest } = await import('./submitRequest')
    const { initialDraft } = await import('../hooks/orderDraftReducer')
    const draft = { ...initialDraft, customer: baseCustomer, lines: [line(rice)] }
    const preview = calculatePreview(input({ lines: draft.lines, payment: { mode: 'CUSTOM', amount: 0 } }))
    const request = buildSubmitRequest({ draft, paymentMethodCode: 'TIEN_MAT', preview, creditApproval: null })
    expect(request.payment).toBeNull()
    expect(request.lines[0]).toMatchObject({ containerSituation: null, customerContainer: null })
  })
})
