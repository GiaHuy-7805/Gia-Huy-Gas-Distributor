import { SEED_SAMPLE_DATA } from '../../../shared/config/seedData'
import { ApiError } from '../../../shared/api/ApiError'
import type { FieldErrors, Page } from '../../../shared/api/types'
import { addDaysIso, todayIsoDate } from '../../../shared/utils/date'
import { toVietnamDateKey } from '../../../shared/utils/format'
import { buildReceivables } from '../../debts/services/receivableReadModel'
import { getOrderStore, type OrderStore } from '../../orders/mocks/orderStore'
import type { Customer, OrderDetail } from '../../orders/types'
import { agreedPriceState, dateRangesOverlap, MAX_COLLECTION_PERIOD_DAYS } from '../rules'
import type { CustomerService } from '../services/customerService'
import type {
  AgreedPrice,
  AgreedPriceInput,
  CustomerCreateInput,
  CustomerDetail,
  CustomerInput,
  CustomerListQuery,
  CustomerOrder,
  CustomerStatus,
  CustomerSummary,
  DebtItem,
  PaymentItem,
  ProductRef,
  ShellDebtItem,
  ShellDeclaration,
} from '../types'

/**
 * Mock adapter: KHÔNG có kho khách hàng riêng. Danh tính khách (mã, tên, nhóm, điện thoại, hạn mức, kỳ thu nợ) là danh sách khách
 * của kho đơn chuẩn `getOrderStore()`, cùng danh sách với màn Tạo đơn. Đơn, tổng nợ, nợ quá hạn, vỏ đang mượn và lịch sử thanh toán
 * được DẪN XUẤT từ đơn hàng và từ read-model công nợ mỗi lần đọc, nên luôn khớp trang Công nợ và Danh sách đơn.
 * Chỉ phần hồ sơ mà đơn không có (người liên hệ, ghi chú, trạng thái giao dịch, khai báo vỏ, giá thỏa thuận) nằm ở `ProfileExtras`.
 * Dữ liệu nằm trong bộ nhớ: tải lại trang là về dữ liệu mẫu ban đầu. Mọi bản ghi mang `isDemo = true`.
 */
const LATENCY_MS = 250

interface ProfileExtras {
  contactPerson: string
  note: string
  status: CustomerStatus
  createdAt: string
  updatedAt: string
  shellDeclaration: ShellDeclaration | null
  agreedPrices: AgreedPrice[]
}

/** Gắn với đúng đối tượng kho đơn: đặt lại kho (`resetOrderStore`) thì phần hồ sơ riêng cũng được đặt lại. */
const extrasByStore = new WeakMap<OrderStore, Map<string, ProfileExtras>>()
let nextPriceNumber = 100

const delay = <T>(value: () => T): Promise<T> =>
  new Promise((resolve, reject) => {
    setTimeout(() => {
      try {
        resolve(value())
      } catch (error) {
        reject(error)
      }
    }, LATENCY_MS)
  })

const clone = <T>(value: T): T => structuredClone(value)

function notFound(): ApiError {
  return new ApiError({ status: 404, code: 'CUSTOMER_NOT_FOUND', message: 'Không tìm thấy khách hàng.' })
}

function validationError(fieldErrors: FieldErrors): ApiError {
  return new ApiError({ status: 400, code: 'VALIDATION_ERROR', message: 'Dữ liệu không hợp lệ.', fieldErrors })
}

function businessError(code: string, message: string): ApiError {
  return new ApiError({ status: 422, code, message })
}

function findCanonical(customerId: string): Customer {
  const customer = getOrderStore().customers.find((item) => item.id === customerId)
  if (!customer) throw notFound()
  return customer
}

const dayKey = (iso: string): string => toVietnamDateKey(iso) ?? iso.slice(0, 10)

/** Giá thỏa thuận hiển thị lấy từ `negotiatedPrices` của khách trong kho chuẩn (cùng nguồn giá mà Tạo đơn đang áp). */
function seedAgreedPrices(customer: Customer, store: OrderStore): AgreedPrice[] {
  return customer.negotiatedPrices
    .flatMap((price) => {
      const product = store.products.find((item) => item.id === price.productId)
      if (!product) return []
      return [{
        id: `gtt-${customer.id}-${price.productId}-${price.validFrom}`,
        productId: product.id, productName: product.name, unit: product.unit, defaultPrice: product.defaultPrice,
        mode: 'GIA_CO_DINH' as const, value: price.price, note: price.note ?? '',
        startDate: price.validFrom, endDate: price.validTo,
        createdAt: `${price.validFrom}T00:00:00+07:00`, createdBy: 'Dữ liệu mẫu',
      }]
    })
    .sort((a, b) => b.startDate.localeCompare(a.startDate))
}

function extrasOf(customer: Customer): ProfileExtras {
  const store = getOrderStore()
  let map = extrasByStore.get(store)
  if (!map) {
    map = new Map()
    extrasByStore.set(store, map)
  }
  let extras = map.get(customer.id)
  if (!extras) {
    const first = store.orders.filter((order) => order.customer.id === customer.id).map((order) => order.createdAt).sort()[0]
    const createdAt = first ?? new Date().toISOString()
    extras = { contactPerson: '', note: '', status: 'HOAT_DONG', createdAt, updatedAt: createdAt, shellDeclaration: null, agreedPrices: seedAgreedPrices(customer, store) }
    map.set(customer.id, extras)
  }
  return extras
}

/* ------------------------------------------------------------------ Dẫn xuất từ đơn hàng */

interface Metrics {
  totalDebt: number
  overdueDebt: number
  shellBorrowedCount: number
}

const outstandingShells = (order: OrderDetail): number =>
  order.status === 'HUY' || !order.shell ? 0 : Math.max(0, order.shell.borrowedQuantity - (order.shell.returnedQuantity ?? 0))

function metricsByCustomer(): Map<string, Metrics> {
  const { orders, customers } = getOrderStore()
  const metrics = new Map<string, Metrics>()
  const of = (id: string): Metrics => {
    const existing = metrics.get(id)
    if (existing) return existing
    const created = { totalDebt: 0, overdueDebt: 0, shellBorrowedCount: 0 }
    metrics.set(id, created)
    return created
  }
  // Cùng read-model với trang Công nợ: số nợ ở đây không thể lệch số nợ ở đó.
  for (const item of buildReceivables({ orders, customers }, todayIsoDate())) {
    const target = of(item.customerId)
    target.totalDebt += item.remaining
    if (item.status === 'QUA_HAN') target.overdueDebt += item.remaining
  }
  for (const order of orders) of(order.customer.id).shellBorrowedCount += outstandingShells(order)
  return metrics
}

const NO_METRICS: Metrics = { totalDebt: 0, overdueDebt: 0, shellBorrowedCount: 0 }

function creditOf(customer: Customer) {
  return {
    allowCredit: customer.group === 'VANG_LAI' ? false : customer.allowCredit,
    creditLimit: customer.creditLimit,
    debtMode: customer.debtMode ?? 'TUNG_DON',
    collectionPeriodDays: customer.group === 'LE' ? (customer.debtPeriodDays ?? null) : null,
    paymentDueDays: customer.group === 'QUAN' ? (customer.paymentTermDays ?? null) : null,
  }
}

function toSummary(customer: Customer, metrics: Metrics): CustomerSummary {
  return {
    id: customer.id,
    code: customer.code,
    name: customer.name,
    group: customer.group,
    phone: customer.phone,
    status: extrasOf(customer).status,
    credit: creditOf(customer),
    debtMode: customer.debtMode ?? 'TUNG_DON',
    concurrentDebtThreshold: customer.concurrentDebtThreshold ?? 1,
    consecutiveFullOntimePayments: customer.consecutiveFullOntimePayments ?? 0,
    totalDebt: metrics.totalDebt,
    overdueDebt: metrics.overdueDebt,
    shellBorrowedCount: metrics.shellBorrowedCount,
    depositHeld: 0,
    isDemo: SEED_SAMPLE_DATA,
  }
}

function toCustomerOrder(order: OrderDetail): CustomerOrder {
  return {
    id: order.id,
    code: order.code,
    createdAt: order.createdAt,
    status: order.status,
    shellStatus: order.shell?.status ?? null,
    deliveryType: order.fulfillment === 'GIAO_TAN_NOI' ? 'GIAO_TAN_NOI' : 'TAI_CUA_HANG',
    lines: order.lines.map((line) => ({ productName: line.productName, quantity: line.quantity, unitPrice: line.unitPrice })),
    shellAmount: order.shellChargeAmount + order.shellAdjustments.reduce((sum, item) => sum + item.amount, 0),
    total: order.totalAmount,
    paid: order.paidAmount,
    debt: order.debtAmount,
  }
}

function toShellDebt(order: OrderDetail): ShellDebtItem | null {
  if (order.status === 'HUY' || !order.shell || order.shell.borrowedQuantity <= 0) return null
  const returned = order.shell.returnedQuantity ?? 0
  return {
    id: `shell-${order.id}`,
    orderCode: order.code,
    productName: order.lines.filter((line) => line.shell).map((line) => line.productName).join(', '),
    borrowedQuantity: order.shell.borrowedQuantity,
    returnedQuantity: returned,
    outstandingQuantity: Math.max(0, order.shell.borrowedQuantity - returned),
    since: dayKey(order.shell.confirmedAt ?? order.createdAt),
  }
}

function toDetail(customer: Customer): CustomerDetail {
  const { orders, customers } = getOrderStore()
  const extras = extrasOf(customer)
  const own = orders.filter((order) => order.customer.id === customer.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  const receivables = buildReceivables({ orders, customers }, todayIsoDate()).filter((item) => item.customerId === customer.id)
  const debts: DebtItem[] = receivables
    .map((item) => ({
      id: item.id,
      label: item.label,
      orderCode: item.orders.map((order) => order.orderCode).join(', '),
      orderDate: item.earliestOrderDate,
      dueDate: item.dueDate,
      amount: item.totalAmount,
      paid: item.paidAmount,
      remaining: item.remaining,
    }))
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
  const payments: PaymentItem[] = own
    .flatMap((order) => order.payments.map((payment) => ({
      id: payment.id,
      paidAt: payment.paidAt,
      amount: payment.amount,
      method: payment.method,
      appliedTo: order.status === 'HUY' ? `${order.code} (đơn đã hủy)` : order.code,
      receivedBy: payment.receivedBy.fullName,
    })))
    .sort((a, b) => b.paidAt.localeCompare(a.paidAt))
  const metrics = metricsByCustomer().get(customer.id) ?? NO_METRICS
  return {
    ...toSummary(customer, metrics),
    contactPerson: extras.contactPerson,
    address: customer.address ?? '',
    note: extras.note,
    createdAt: extras.createdAt,
    updatedAt: extras.updatedAt,
    shellDeclaration: extras.shellDeclaration,
    orders: own.map(toCustomerOrder),
    debts,
    payments,
    shellDebts: own.flatMap((order) => toShellDebt(order) ?? []).sort((a, b) => a.since.localeCompare(b.since)),
    // Cọc vỏ cũ chỉ xem/xử lý ở trang Vỏ bình; đơn mới không tạo cọc.
    deposits: [],
    agreedPrices: clone(extras.agreedPrices),
  }
}

const stripDiacritics = (value: string) =>
  value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase()

function matchesQuery(summary: CustomerSummary, query: CustomerListQuery): boolean {
  const text = query.q.trim()
  if (text !== '') {
    const needle = stripDiacritics(text)
    const digits = text.replace(/\D/g, '')
    const byText = stripDiacritics(summary.name).includes(needle) || stripDiacritics(summary.code).includes(needle)
    const byPhone = digits !== '' && summary.phone.replace(/\D/g, '').includes(digits)
    if (!byText && !byPhone) return false
  }
  if (query.group !== 'ALL' && summary.group !== query.group) return false
  if (query.status !== 'ALL' && summary.status !== query.status) return false
  if (query.hasDebt && summary.totalDebt <= 0) return false
  if (query.overdue && summary.overdueDebt <= 0) return false
  if (query.borrowingShell && summary.shellBorrowedCount <= 0) return false
  return true
}

function checkCreditRules(input: CustomerInput): void {
  const errors: FieldErrors = {}
  const { credit, group } = input
  if (group === 'VANG_LAI' && credit.allowCredit) {
    errors.allowCredit = 'Khách vãng lai không được mua nợ.'
  }
  if (credit.allowCredit && group !== 'VANG_LAI') {
    if (credit.creditLimit < 0) errors.creditLimit = 'Hạn mức nợ không được âm.'
    if (group === 'LE' && credit.collectionPeriodDays !== null && credit.collectionPeriodDays > MAX_COLLECTION_PERIOD_DAYS) {
      errors.collectionPeriodDays = `Kỳ thu nợ khách LE tối đa ${MAX_COLLECTION_PERIOD_DAYS} ngày (BR-11).`
    }
    if (group === 'QUAN' && credit.paymentDueDays !== null && credit.paymentDueDays < 1) {
      errors.paymentDueDays = 'Khách QUAN cần số ngày thanh toán lớn hơn 0.'
    }
  }
  if (Object.keys(errors).length > 0) throw validationError(errors)
}

function buildAgreedPrice(input: AgreedPriceInput): AgreedPrice {
  const product = getOrderStore().products.find((item) => item.id === input.productId)
  if (!product) throw validationError({ productId: 'Sản phẩm không tồn tại.' })
  nextPriceNumber += 1
  return {
    id: `gtt-new-${nextPriceNumber}`,
    productId: product.id,
    productName: product.name,
    unit: product.unit,
    defaultPrice: product.defaultPrice,
    mode: input.mode,
    value: input.value,
    note: input.note,
    startDate: input.startDate,
    endDate: input.endDate,
    createdAt: new Date().toISOString(),
    createdBy: 'Người dùng',
  }
}

/** Đồng bộ danh sách giá thỏa thuận về `customer.negotiatedPrices` trong kho đơn chuẩn để Tạo đơn áp dụng ngay. */
function syncNegotiatedPrices(customer: Customer, agreedPrices: readonly AgreedPrice[]): void {
  customer.negotiatedPrices = agreedPrices.map((item) => ({
    productId: item.productId,
    price: item.mode === 'GIA_CO_DINH' ? item.value : Math.max(0, item.defaultPrice - item.value),
    validFrom: item.startDate,
    validTo: item.endDate,
    ...(item.note ? { note: item.note } : {}),
  }))
}

/** BR-25: giá mới kèm ngày bắt đầu; giá cũ còn mở được đóng lại tới hôm trước, không bị ghi đè hay xóa. */
function applyAgreedPrice(customer: Customer, extras: ProfileExtras, input: AgreedPriceInput): void {
  if (customer.group !== 'QUAN') {
    throw businessError('AGREED_PRICE_NOT_ALLOWED', 'Chỉ khách QUAN có giá thỏa thuận; khách LE/vãng lai dùng giá mặc định.')
  }
  const today = todayIsoDate()
  if (input.startDate < today) {
    throw validationError({ startDate: 'Ngày bắt đầu không được ở quá khứ.' })
  }
  if (input.endDate !== null && input.endDate < input.startDate) {
    throw validationError({ endDate: 'Ngày hết hiệu lực phải từ ngày bắt đầu trở đi.' })
  }
  const sameProduct = extras.agreedPrices.filter((item) => item.productId === input.productId)
  const closable = sameProduct.filter((item) => item.endDate === null && item.startDate < input.startDate)
  const blocking = sameProduct.filter((item) => !closable.includes(item) && dateRangesOverlap(item, input))
  if (blocking.length > 0) {
    throw validationError({ startDate: 'Trùng khoảng hiệu lực với một mức giá khác của cùng sản phẩm.' })
  }
  for (const item of closable) item.endDate = addDaysIso(input.startDate, -1)
  extras.agreedPrices.push(buildAgreedPrice(input))
  extras.agreedPrices.sort((a, b) => b.startDate.localeCompare(a.startDate))
  syncNegotiatedPrices(customer, extras.agreedPrices)
  extras.updatedAt = new Date().toISOString()
}

/** Mã khách kế tiếp: khách lẻ KH00xx, khách quán KH01xx, vãng lai KH02xx. */
function nextCode(group: Customer['group'], customers: readonly Customer[]): string {
  const [low, high] = group === 'LE' ? [0, 99] : group === 'QUAN' ? [100, 199] : [200, 999]
  const used = customers.flatMap((item) => {
    const number = /^KH(\d{4})$/.exec(item.code)?.[1]
    return number === undefined ? [] : [Number(number)]
  })
  const inBlock = used.filter((value) => value >= low && value <= high)
  const next = (inBlock.length > 0 ? Math.max(...inBlock) : low) + 1
  return `KH${String(next).padStart(4, '0')}`
}

export const mockCustomerService: CustomerService = {
  list(query) {
    return delay<Page<CustomerSummary>>(() => {
      const metrics = metricsByCustomer()
      const matched = getOrderStore().customers
        .map((customer) => toSummary(customer, metrics.get(customer.id) ?? NO_METRICS))
        .filter((summary) => matchesQuery(summary, query))
        .sort((a, b) => a.code.localeCompare(b.code))
      const start = (query.page - 1) * query.pageSize
      return { items: matched.slice(start, start + query.pageSize), total: matched.length, page: query.page, pageSize: query.pageSize }
    })
  },

  get(customerId) {
    return delay(() => toDetail(findCanonical(customerId)))
  },

  create(input: CustomerCreateInput) {
    return delay(() => {
      checkCreditRules(input)
      if (input.group !== 'QUAN' && input.agreedPrices.length > 0) {
        throw businessError('AGREED_PRICE_NOT_ALLOWED', 'Chỉ khách QUAN có giá thỏa thuận (BR-06).')
      }
      const store = getOrderStore()
      store.sequence += 1
      // Khách mới vào đúng danh sách khách của kho chuẩn, nên Tạo đơn chọn được ngay.
      const allowCredit = input.group === 'VANG_LAI' ? false : input.credit.allowCredit
      const created: Customer = {
        id: `c-new-${store.sequence}`,
        code: nextCode(input.group, store.customers),
        name: input.name,
        phone: input.phone,
        address: input.address,
        group: input.group,
        isNew: true,
        allowCredit,
        creditLimit: input.credit.creditLimit,
        debtMode: input.group === 'VANG_LAI' ? 'TUNG_DON' : (input.credit.debtMode ?? 'TUNG_DON'),
        concurrentDebtThreshold: 1,
        consecutiveFullOntimePayments: 0,
        currentDebt: 0,
        borrowedContainers: 0,
        depositHeld: 0,
        ...(input.group === 'LE' && input.credit.collectionPeriodDays !== null ? { debtPeriodDays: input.credit.collectionPeriodDays } : {}),
        ...(input.group === 'QUAN' && input.credit.paymentDueDays !== null ? { paymentTermDays: input.credit.paymentDueDays } : {}),
        negotiatedPrices: [],
      }
      store.customers.unshift(created)
      const extras = extrasOf(created)
      const now = new Date().toISOString()
      Object.assign(extras, { contactPerson: input.contactPerson, note: input.note, createdAt: now, updatedAt: now, shellDeclaration: input.shell })
      // Chỉ GHI NHẬN thông tin vỏ khách khai báo. Không tự nhập kho vỏ hay tạo nợ vỏ/cọc.
      for (const price of input.agreedPrices) applyAgreedPrice(created, extras, price)
      return toDetail(created)
    })
  },

  update(customerId, input) {
    return delay(() => {
      const customer = findCanonical(customerId)
      if (input.group !== customer.group) {
        throw businessError('GROUP_CHANGE_NOT_SUPPORTED', 'Chưa hỗ trợ đổi nhóm khách; quy tắc nghiệp vụ cần được xác nhận.')
      }
      checkCreditRules(input)
      // Sửa thẳng vào khách của kho chuẩn; đơn cũ giữ nguyên ảnh chụp tên/điện thoại lúc lập đơn.
      Object.assign(customer, {
        name: input.name,
        phone: input.phone,
        address: input.address,
        allowCredit: customer.group === 'VANG_LAI' ? false : input.credit.allowCredit,
        creditLimit: input.credit.creditLimit,
        ...(input.credit.debtMode && customer.group !== 'VANG_LAI' ? { debtMode: input.credit.debtMode } : {}),
        debtPeriodDays: customer.group === 'LE' ? (input.credit.collectionPeriodDays ?? undefined) : customer.debtPeriodDays,
        paymentTermDays: customer.group === 'QUAN' ? (input.credit.paymentDueDays ?? undefined) : customer.paymentTermDays,
      })
      const extras = extrasOf(customer)
      Object.assign(extras, { contactPerson: input.contactPerson, note: input.note, updatedAt: new Date().toISOString() })
      return toDetail(customer)
    })
  },

  setStatus(customerId, status) {
    return delay(() => {
      const customer = findCanonical(customerId)
      const extras = extrasOf(customer)
      extras.status = status
      extras.updatedAt = new Date().toISOString()
      return toDetail(customer)
    })
  },

  addAgreedPrice(customerId, input) {
    return delay(() => {
      const customer = findCanonical(customerId)
      const extras = extrasOf(customer)
      applyAgreedPrice(customer, extras, input)
      return clone(extras.agreedPrices)
    })
  },

  endAgreedPrice(customerId, priceId, endDate) {
    return delay(() => {
      const customer = findCanonical(customerId)
      const extras = extrasOf(customer)
      const price = extras.agreedPrices.find((item) => item.id === priceId)
      if (!price) throw new ApiError({ status: 404, code: 'AGREED_PRICE_NOT_FOUND', message: 'Không tìm thấy mức giá thỏa thuận.' })
      if (endDate < price.startDate) throw validationError({ endDate: 'Ngày hết hiệu lực phải từ ngày bắt đầu trở đi.' })
      if (agreedPriceState(price, todayIsoDate()) === 'HET_HAN') {
        throw businessError('AGREED_PRICE_ALREADY_ENDED', 'Mức giá này đã hết hiệu lực.')
      }
      price.endDate = endDate
      syncNegotiatedPrices(customer, extras.agreedPrices)
      extras.updatedAt = new Date().toISOString()
      return clone(extras.agreedPrices)
    })
  },

  listProducts() {
    return delay((): ProductRef[] => getOrderStore().products.map((product) => ({ id: product.id, name: product.name, unit: product.unit, defaultPrice: product.defaultPrice })))
  },
}
