import { formatVnd, toVietnamDateKey } from '../../../shared/utils/format'
import { MOCK_STAFF, type MockStaffKey } from '../../../shared/mocks/mockDirectory'
import { refreshOrderAmounts } from '../lib/orderAmounts'
import { buildShellConfirmation, categoryToShellSize, defaultShellAllocations, shellChargeForLine, shellQuantityOf } from '../lib/shellPricing'
import type {
  ConfirmShellInput, Customer, DeliveryPerson, DeliveryPersonRef, FulfillmentType, OrderDetail, OrderEvent, OrderLine, OrderPayment, OrderShellStatus, OrderStatus, Product, ShellPricing, StaffRef,
} from '../types'

/**
 * DỮ LIỆU DEMO cho danh sách/chi tiết đơn, dựng trên chính khách hàng, sản phẩm và người giao của `orderMockData`
 * (một nguồn duy nhất, không còn kho khách/sản phẩm riêng cho Tạo đơn). Việc tính tiền ở đây chỉ để mock nhất quán;
 * khi có API thật, backend là nơi tính tiền cuối cùng (BR-21).
 *
 * Mọi đơn có vỏ mặc định tính sẵn tiền gas + tiền vỏ. Thanh toán và vỏ đều do quản lý xác nhận sau khi giao.
 */
const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR
const VN_OFFSET = 7 * HOUR

function startOfTodayVn(now: number): number {
  return Math.floor((now + VN_OFFSET) / DAY) * DAY - VN_OFFSET
}

export interface OrderSeed {
  customers: readonly Customer[]
  products: readonly Product[]
  deliveryPeople: readonly DeliveryPerson[]
  pricing: ShellPricing
}

type Creator = Extract<MockStaffKey, 'admin' | 'manager'>

interface LineSpec {
  product: string
  qty: number
}

interface OrderSpec {
  daysAgo: number
  hour: number
  minute: number
  customer: string
  creator: Creator
  /** Mã người giao (`u-ship-*`); `null` = khách tự đến lấy. */
  shipper: string | null
  /** Mặc định: có người giao = giao tận nơi, không có = tại cửa hàng. `'GIAO_TAN_NOI'` + shipper null = giao tận nơi chưa gán người. */
  fulfillment?: FulfillmentType
  status: OrderStatus
  lines: readonly LineSpec[]
  /** Bỏ trống = quản lý chưa xác nhận vỏ. Bỏ qua với đơn không có vỏ. */
  shell?: SeedShell
  /** Bỏ trống = quản lý chưa xác nhận tiền. `'FULL'` = thu đủ phần còn lại. */
  pay?: number | 'FULL'
  cancel?: { from: 'NHAP'; by: Creator; reason: string }
  note?: string
}

const L = (product: string, qty: number): LineSpec => ({ product, qty })
/** Cách chia vỏ của đơn mẫu: toàn bộ đổi / toàn bộ mượn / toàn bộ mua (giữ tiền vỏ), kèm vỏ dư bán lại nếu có. */
interface SeedShell { mode: 'DA_THU' | 'MUON' | 'MUA'; buybacks?: ConfirmShellInput['buybacks'] }
const DA_THU: SeedShell = { mode: 'DA_THU' }
const MUON: SeedShell = { mode: 'MUON' }
const buyback = (condition: 'CUNG_HANG_MOI' | 'CUNG_HANG_CU' | 'KHAC_HANG', size: 'NHO' | 'LON' = 'NHO', quantity = 1): SeedShell => ({
  mode: 'MUA', buybacks: [{ size, condition, quantity }],
})

function seedShellInput(shell: SeedShell, lines: readonly OrderLine[]): ConfirmShellInput {
  const allocations = defaultShellAllocations(lines).map((item) => {
    const ordered = item.buy
    return shell.mode === 'DA_THU' ? { ...item, buy: 0, exchange: ordered } : shell.mode === 'MUON' ? { ...item, buy: 0, borrow: ordered } : item
  })
  return { allocations, buybacks: shell.buybacks ?? [] }
}

// Khóa khách: hoa mai thu hai my tai le (LE) · sau hoabinh lau79 coba (QUAN). Khóa sản phẩm: gas12 gas12sp gas45 rice water.
const SPECS: readonly OrderSpec[] = [
  { daysAgo: 0, hour: 8, minute: 5, customer: 'hoa', creator: 'admin', shipper: null, status: 'HOAN_THANH', lines: [L('gas12', 1)], shell: DA_THU, pay: 'FULL' },
  { daysAgo: 0, hour: 8, minute: 40, customer: 'sau', creator: 'manager', shipper: 'u-ship-tai', status: 'NHAP', lines: [L('gas12', 4), L('water', 2)], note: 'Giao trước 10h, quán chuẩn bị mở bán.' },
  { daysAgo: 0, hour: 9, minute: 15, customer: 'my', creator: 'admin', shipper: 'u-ship-khoa', status: 'NHAP', lines: [L('gas12sp', 1)], shell: DA_THU },
  { daysAgo: 0, hour: 9, minute: 50, customer: 'mai', creator: 'manager', shipper: null, status: 'HOAN_THANH', lines: [L('gas12', 1)], shell: DA_THU, pay: 200_000 },
  { daysAgo: 0, hour: 10, minute: 20, customer: 'hoabinh', creator: 'manager', shipper: 'u-ship-tai', status: 'NHAP', lines: [L('gas12', 2), L('rice', 1)], shell: MUON },
  { daysAgo: 0, hour: 10, minute: 45, customer: 'tai', creator: 'admin', shipper: 'u-ship-khoa', status: 'NHAP', lines: [L('gas12', 1)], shell: buyback('KHAC_HANG'), pay: 0 },
  { daysAgo: 0, hour: 11, minute: 10, customer: 'lau79', creator: 'admin', shipper: 'u-ship-tai', status: 'HOAN_THANH', lines: [L('gas12', 3)], shell: DA_THU, pay: 1_000_000 },
  { daysAgo: 0, hour: 13, minute: 30, customer: 'coba', creator: 'manager', shipper: null, fulfillment: 'GIAO_TAN_NOI', status: 'NHAP', lines: [L('gas45', 1)] },
  { daysAgo: 1, hour: 7, minute: 50, customer: 'hoa', creator: 'manager', shipper: 'u-ship-tai', status: 'HOAN_THANH', lines: [L('gas12', 2)], shell: DA_THU, pay: 'FULL' },
  { daysAgo: 1, hour: 8, minute: 30, customer: 'coba', creator: 'admin', shipper: 'u-ship-khoa', status: 'HOAN_THANH', lines: [L('gas12', 2)], shell: DA_THU, pay: 0 },
  { daysAgo: 1, hour: 9, minute: 45, customer: 'sau', creator: 'manager', shipper: 'u-ship-tai', status: 'HOAN_THANH', lines: [L('gas12', 5), L('water', 3)], shell: DA_THU, pay: 'FULL' },
  { daysAgo: 1, hour: 14, minute: 0, customer: 'mai', creator: 'admin', shipper: null, status: 'HOAN_THANH', lines: [L('rice', 2)], pay: 'FULL' },
  { daysAgo: 1, hour: 15, minute: 30, customer: 'hoa', creator: 'manager', shipper: 'u-ship-khoa', status: 'HOAN_THANH', lines: [L('gas12sp', 1)], shell: DA_THU, pay: 'FULL' },
  { daysAgo: 2, hour: 8, minute: 10, customer: 'hoabinh', creator: 'admin', shipper: 'u-ship-tai', status: 'HOAN_THANH', lines: [L('gas12', 2)], shell: MUON, pay: 'FULL' },
  { daysAgo: 2, hour: 10, minute: 0, customer: 'hai', creator: 'manager', shipper: null, status: 'HOAN_THANH', lines: [L('gas12', 1)], shell: DA_THU, pay: 'FULL' },
  { daysAgo: 2, hour: 16, minute: 20, customer: 'lau79', creator: 'manager', shipper: 'u-ship-khoa', status: 'HOAN_THANH', lines: [L('gas12', 4), L('gas45', 1)], shell: DA_THU, pay: 0 },
  { daysAgo: 3, hour: 9, minute: 0, customer: 'sau', creator: 'admin', shipper: 'u-ship-khoa', status: 'HOAN_THANH', lines: [L('gas12', 1)], shell: MUON, pay: 'FULL' },
  { daysAgo: 3, hour: 11, minute: 30, customer: 'coba', creator: 'manager', shipper: 'u-ship-tai', status: 'HOAN_THANH', lines: [L('gas12', 3)], shell: DA_THU, pay: 500_000 },
  { daysAgo: 3, hour: 17, minute: 45, customer: 'mai', creator: 'admin', shipper: null, status: 'HUY', lines: [L('gas12', 2)], cancel: { from: 'NHAP', by: 'admin', reason: '' } },
  { daysAgo: 4, hour: 7, minute: 30, customer: 'sau', creator: 'manager', shipper: 'u-ship-tai', status: 'HOAN_THANH', lines: [L('gas12', 6)], shell: DA_THU, pay: 'FULL' },
  { daysAgo: 4, hour: 13, minute: 15, customer: 'thu', creator: 'admin', shipper: 'u-ship-khoa', status: 'HOAN_THANH', lines: [L('gas45', 1)], shell: buyback('CUNG_HANG_MOI', 'LON'), pay: 'FULL' },
  { daysAgo: 5, hour: 8, minute: 45, customer: 'hoabinh', creator: 'manager', shipper: 'u-ship-loc', status: 'HOAN_THANH', lines: [L('gas12', 2), L('rice', 1)], shell: DA_THU, pay: 0 },
  { daysAgo: 5, hour: 15, minute: 0, customer: 'hoa', creator: 'admin', shipper: null, status: 'HOAN_THANH', lines: [L('gas12', 1), L('water', 2)], shell: DA_THU, pay: 'FULL' },
  { daysAgo: 6, hour: 9, minute: 30, customer: 'lau79', creator: 'admin', shipper: 'u-ship-khoa', status: 'HOAN_THANH', lines: [L('gas12', 4)], shell: DA_THU, pay: 'FULL' },
  { daysAgo: 6, hour: 10, minute: 10, customer: 'hai', creator: 'manager', shipper: null, status: 'HOAN_THANH', lines: [L('gas12', 1)], shell: buyback('CUNG_HANG_CU'), pay: 'FULL' },
  { daysAgo: 7, hour: 10, minute: 0, customer: 'lau79', creator: 'manager', shipper: 'u-ship-tai', status: 'HOAN_THANH', lines: [L('gas12', 2)], shell: MUON, pay: 'FULL' },
  { daysAgo: 8, hour: 8, minute: 0, customer: 'mai', creator: 'manager', shipper: 'u-ship-tai', status: 'HOAN_THANH', lines: [L('gas12sp', 1), L('rice', 2)], shell: DA_THU, pay: 300_000 },
  { daysAgo: 9, hour: 14, minute: 25, customer: 'coba', creator: 'manager', shipper: 'u-ship-khoa', status: 'HOAN_THANH', lines: [L('gas12', 2)], shell: DA_THU, pay: 'FULL' },
  { daysAgo: 10, hour: 9, minute: 5, customer: 'sau', creator: 'manager', shipper: 'u-ship-tai', status: 'HOAN_THANH', lines: [L('gas12', 7)], shell: DA_THU, pay: 0 },
  { daysAgo: 11, hour: 11, minute: 0, customer: 'hoa', creator: 'admin', shipper: 'u-ship-khoa', status: 'HOAN_THANH', lines: [L('gas12', 1)], shell: DA_THU, pay: 'FULL' },
  { daysAgo: 12, hour: 8, minute: 20, customer: 'hoabinh', creator: 'admin', shipper: 'u-ship-tai', status: 'HOAN_THANH', lines: [L('gas12', 3)], shell: DA_THU, pay: 'FULL' },
  { daysAgo: 13, hour: 9, minute: 20, customer: 'le', creator: 'manager', shipper: 'u-ship-tai', status: 'HOAN_THANH', lines: [L('gas12', 2)], shell: buyback('KHAC_HANG', 'NHO', 2), pay: 'FULL' },
  { daysAgo: 14, hour: 16, minute: 10, customer: 'thu', creator: 'manager', shipper: null, status: 'HOAN_THANH', lines: [L('water', 4), L('rice', 1)], pay: 'FULL' },
  { daysAgo: 15, hour: 9, minute: 40, customer: 'lau79', creator: 'admin', shipper: 'u-ship-khoa', status: 'HOAN_THANH', lines: [L('gas12', 6), L('gas45', 2)], shell: DA_THU, pay: 2_000_000 },
  { daysAgo: 16, hour: 15, minute: 0, customer: 'coba', creator: 'admin', shipper: 'u-ship-khoa', status: 'HOAN_THANH', lines: [L('gas12', 1)], shell: MUON, pay: 'FULL' },
  { daysAgo: 18, hour: 10, minute: 30, customer: 'mai', creator: 'manager', shipper: 'u-ship-tai', status: 'HOAN_THANH', lines: [L('gas12', 1)], shell: DA_THU, pay: 'FULL' },
  { daysAgo: 20, hour: 8, minute: 15, customer: 'hai', creator: 'manager', shipper: null, status: 'HOAN_THANH', lines: [L('gas12sp', 1)], shell: DA_THU, pay: 'FULL' },
]

const PRODUCT_KEYS: Record<string, string> = {
  gas12: 'p-gas12-hp', gas12sp: 'p-gas12-sp', gas45: 'p-gas45-hp', rice: 'p-gao-st25', water: 'p-nuoc-20l',
}

/** Giá thỏa thuận còn hiệu lực hôm nay (BR-07, BR-08); không có thì dùng giá mặc định. */
function negotiatedPriceOf(customer: Customer, productId: string, dateKey: string): number | undefined {
  return customer.negotiatedPrices.find((item) => item.productId === productId && item.validFrom <= dateKey && (item.validTo === null || item.validTo >= dateKey))?.price
}

export function buildOrderLines(customer: Customer, products: readonly Product[], specs: readonly LineSpec[], pricing: ShellPricing, orderId: string, dateKey: string): OrderLine[] {
  return specs.map((spec, index) => {
    const product = products.find((item) => item.id === (PRODUCT_KEYS[spec.product] ?? spec.product))
    if (!product) throw new Error(`Mock: không có sản phẩm ${spec.product}`)
    const negotiated = negotiatedPriceOf(customer, product.id, dateKey)
    const unitPrice = negotiated ?? product.defaultPrice
    const size = product.hasContainer ? categoryToShellSize(product.category) : null
    return {
      id: `${orderId}-l${index + 1}`,
      productId: product.id,
      productName: product.name,
      categoryName: product.category,
      quantity: spec.qty,
      unitPrice,
      priceSource: negotiated === undefined ? 'GIA_MAC_DINH' : 'GIA_THOA_THUAN',
      discountAmount: 0,
      lineAmount: unitPrice * spec.qty,
      shell: size ? { size, chargePerUnit: shellChargeForLine(pricing, size, 1) } : null,
    }
  })
}

/** Số hóa đơn `YYYYMMDD-001`: một đơn một số, sinh khi tạo đơn. */
export function nextInvoiceNumber(orders: readonly Pick<OrderDetail, 'invoiceNumber'>[], dateKey: string): string {
  const prefix = `${dateKey.replaceAll('-', '')}-`
  const used = orders.filter((order) => order.invoiceNumber.startsWith(prefix)).map((order) => Number(order.invoiceNumber.slice(prefix.length)))
  return `${prefix}${String(Math.max(0, ...used) + 1).padStart(3, '0')}`
}

export function summarizeLines(lines: readonly OrderLine[]): string {
  const head = lines.slice(0, 2).map((line) => `${line.quantity} × ${line.productName}`).join(', ')
  return lines.length > 2 ? `${head} +${lines.length - 2} mặt hàng` : head
}

export function shellChargeOf(lines: readonly OrderLine[]): number {
  return lines.reduce((sum, line) => sum + (line.shell ? line.shell.chargePerUnit * (line.shell.soldQuantity ?? line.quantity) : 0), 0)
}

export function buildMockOrders(seed: OrderSeed, now: number = Date.now()): OrderDetail[] {
  const today = startOfTodayVn(now)
  const timed = SPECS.map((spec) => ({
    spec,
    createdMs: today - spec.daysAgo * DAY + spec.hour * HOUR + spec.minute * MINUTE,
  })).sort((a, b) => a.createdMs - b.createdMs)

  const perDaySeq = new Map<string, number>()
  const orders: OrderDetail[] = []

  for (const { spec, createdMs } of timed) {
    const dateKey = toVietnamDateKey(createdMs) ?? ''
    const dayKey = dateKey.replaceAll('-', '').slice(2)
    const seq = (perDaySeq.get(dayKey) ?? 0) + 1
    perDaySeq.set(dayKey, seq)
    const code = `DH-${dayKey}-${String(seq).padStart(3, '0')}`
    const id = `ord-${dayKey}-${seq}`

    const customer = seed.customers.find((item) => item.id.endsWith(`-${spec.customer}`))
    if (!customer) throw new Error(`Mock: không có khách ${spec.customer}`)
    const creator: StaffRef = MOCK_STAFF[spec.creator]
    const shipperRef = spec.shipper ? seed.deliveryPeople.find((item) => item.id === spec.shipper) : undefined
    const shipper: DeliveryPersonRef | null = shipperRef ? { id: shipperRef.id, fullName: shipperRef.fullName } : null
    const fulfillment: FulfillmentType = spec.fulfillment ?? (shipper ? 'GIAO_TAN_NOI' : 'TAI_CUA_HANG')
    const lines = buildOrderLines(customer, seed.products, spec.lines, seed.pricing, id, dateKey)

    const goodsAmount = lines.reduce((sum, line) => sum + line.lineAmount - line.discountAmount, 0)
    const shellChargeAmount = shellChargeOf(lines)
    const shellQuantity = shellQuantityOf(lines)
    const wasCompleted = spec.status === 'HOAN_THANH' || spec.cancel?.from === 'HOAN_THANH'
    const createdAt = new Date(createdMs).toISOString()

    const events: OrderEvent[] = [
      { id: `${id}-e1`, type: 'TAO_DON', at: createdAt, actor: creator, description: `Tạo đơn nháp ${code} (tính sẵn tiền gas + tiền vỏ)` },
    ]
    if (shipper) events.push({ id: `${id}-e2`, type: 'PHAN_CONG_GIAO', at: new Date(createdMs + 2 * MINUTE).toISOString(), actor: creator, description: `Phân công người giao: ${shipper.fullName}` })

    // Vỏ: quản lý xác nhận sau khi giao.
    const confirmShellAt = new Date(createdMs + 90 * MINUTE).toISOString()
    let shell: OrderDetail['shell'] = null
    let shellAdjustments: OrderDetail['shellAdjustments'] = []
    if (shellQuantity > 0) {
      if (spec.shell) {
        const result = buildShellConfirmation(seedShellInput(spec.shell, lines), { orderId: id, lines, pricing: seed.pricing, customerGroup: customer.group, now: confirmShellAt, by: creator })
        if (!result.ok) throw new Error(`Mock: ${result.message}`)
        shell = result.state
        shellAdjustments = result.adjustments
        events.push({ id: `${id}-e-shell`, type: 'XAC_NHAN_VO', at: confirmShellAt, actor: creator, description: describeShellEvent(result.state.status, result.adjustments.reduce((sum, item) => sum + item.amount, 0)) })
      } else {
        shell = { status: 'CHUA_XAC_NHAN', quantity: shellQuantity, confirmedAt: null, confirmedBy: null, allocations: [], borrowedQuantity: 0, buybacks: [] }
      }
    }

    // Tiền: quản lý nhập số tiền nhân viên giao hàng mang về.
    const total = Math.max(0, goodsAmount + shellChargeAmount + shellAdjustments.reduce((sum, item) => sum + item.amount, 0))
    const confirmPaymentAt = new Date(createdMs + 100 * MINUTE).toISOString()
    const collected = spec.pay === undefined ? null : spec.pay === 'FULL' ? total : Math.min(spec.pay, total)
    const payments: OrderPayment[] =
      collected && collected > 0
        ? [{ id: `${id}-p1`, paidAt: confirmPaymentAt, amount: collected, method: 'Tiền mặt', receivedBy: creator, note: shipper ? `${shipper.fullName} thu khi giao, quản lý nhập` : undefined }]
        : []
    if (collected !== null) {
      events.push({ id: `${id}-e-pay`, type: 'THANH_TOAN', at: confirmPaymentAt, actor: creator, description: collected > 0 ? `Xác nhận thu ${formatVnd(collected)} (Tiền mặt)` : 'Xác nhận chưa thu đồng nào, khách nợ toàn bộ' })
    }

    const invoiceNumber = nextInvoiceNumber(orders, dateKey)
    const invoice = wasCompleted
      ? { id: `inv-${id}`, number: invoiceNumber, issuedAt: new Date(createdMs + 120 * MINUTE).toISOString() }
      : null
    if (invoice) events.push({ id: `${id}-e-done`, type: 'HOAN_THANH', at: invoice.issuedAt, actor: creator, description: `Hoàn thành đơn, phát hành hóa đơn chính thức ${invoice.number}` })

    const cancellation = spec.cancel
      ? { reason: spec.cancel.reason, cancelledAt: new Date(createdMs + 25 * MINUTE).toISOString(), cancelledBy: MOCK_STAFF[spec.cancel.by], cancelledFrom: spec.cancel.from }
      : null
    if (cancellation) {
      events.push({ id: `${id}-e-cancel`, type: 'HUY', at: cancellation.cancelledAt, actor: cancellation.cancelledBy, description: cancellation.reason ? `Hủy đơn: ${cancellation.reason}` : 'Hủy đơn nháp (chưa hoàn thành, không có hoàn tác tồn/vỏ)' })
    }
    events.sort((a, b) => a.at.localeCompare(b.at))

    const draft: OrderDetail = {
      id, code, createdAt,
      customer: { id: customer.id, name: customer.name, phone: customer.phone, group: customer.group },
      itemsSummary: summarizeLines(lines),
      shellStatus: shell?.status ?? null,
      shellQuantity,
      totalAmount: 0, paidAmount: 0, debtAmount: 0, storePayoutAmount: 0, storePayoutConfirmedAt: null,
      seller: creator,
      shipper,
      fulfillment,
      status: spec.status,
      paymentStatus: null,
      paymentConfirmedAt: collected === null ? null : confirmPaymentAt,
      customerAddress: customer.address ?? '',
      deliveryAddress: fulfillment === 'GIAO_TAN_NOI' ? (customer.address ?? null) : null,
      note: spec.note,
      lines,
      subtotalAmount: lines.reduce((sum, line) => sum + line.lineAmount, 0),
      goodsAmount,
      discountAmount: lines.reduce((sum, line) => sum + line.discountAmount, 0),
      shellChargeAmount,
      shell,
      shellAdjustments,
      storePayout: null,
      payments,
      debtDueDate: null,
      debtPeriodDays: null,
      invoiceNumber,
      revisions: [{ revision: 1, at: createdAt, by: creator, totalAmount: Math.max(0, goodsAmount + shellChargeAmount), lines }],
      invoice,
      cancellation,
      events,
    }
    orders.push(refreshOrderAmounts(draft, { group: customer.group, paymentTermDays: customer.paymentTermDays, debtPeriodDays: customer.debtPeriodDays }))
  }
  return orders
}

export function describeShellEvent(status: OrderShellStatus, adjustmentTotal: number): string {
  switch (status) {
    case 'MUA_VO': return adjustmentTotal < 0 ? `Xác nhận vỏ: mua vỏ (giữ tiền vỏ), thu vỏ dư trừ ${formatVnd(-adjustmentTotal)} vào đơn` : 'Xác nhận vỏ: mua vỏ, giữ tiền vỏ'
    case 'DA_THU': return `Xác nhận vỏ: có đổi vỏ, điều chỉnh tiền đơn ${formatVnd(adjustmentTotal)}`
    case 'MUON_VO': return `Xác nhận vỏ: khách mượn vỏ, ghi nhận nợ vỏ, điều chỉnh tiền đơn ${formatVnd(adjustmentTotal)}`
    default: return 'Chưa xác nhận vỏ'
  }
}
