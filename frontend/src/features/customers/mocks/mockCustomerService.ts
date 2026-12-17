import { ApiError } from '../../../shared/api/ApiError'
import type { FieldErrors, Page } from '../../../shared/api/types'
import { addDaysIso, todayIsoDate } from '../../../shared/utils/date'
import { agreedPriceState, dateRangesOverlap, MAX_COLLECTION_PERIOD_DAYS } from '../rules'
import type { CustomerService } from '../services/customerService'
import type {
  AgreedPrice,
  AgreedPriceInput,
  CustomerCreateInput,
  CustomerDetail,
  CustomerInput,
  CustomerListQuery,
  CustomerSummary,
} from '../types'
import { buildDetail, createSeedCustomers, MOCK_PRODUCTS } from './customerMockData'

/**
 * Mock adapter: lưu trong bộ nhớ của tab, mất khi tải lại trang. Mô phỏng độ trễ mạng và một phần
 * kiểm tra phía server (backend thật mới là nơi quyết định cuối cùng). Mọi bản ghi mang `isDemo = true`.
 */
const LATENCY_MS = 250

let store: CustomerDetail[] | null = null
let nextCustomerNumber = 100
let nextPriceNumber = 100

function customers(): CustomerDetail[] {
  store ??= createSeedCustomers()
  return store
}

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

function findCustomer(customerId: string): CustomerDetail {
  const customer = customers().find((item) => item.id === customerId)
  if (!customer) throw notFound()
  return customer
}

function toSummary(detail: CustomerDetail): CustomerSummary {
  return {
    id: detail.id,
    code: detail.code,
    name: detail.name,
    group: detail.group,
    phone: detail.phone,
    status: detail.status,
    credit: detail.credit,
    totalDebt: detail.totalDebt,
    overdueDebt: detail.overdueDebt,
    shellBorrowedCount: detail.shellBorrowedCount,
    depositHeld: detail.depositHeld,
    isDemo: detail.isDemo,
  }
}

const stripDiacritics = (value: string) =>
  value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase()

function matchesQuery(customer: CustomerDetail, query: CustomerListQuery): boolean {
  const text = query.q.trim()
  if (text !== '') {
    const needle = stripDiacritics(text)
    const digits = text.replace(/\D/g, '')
    const byText = stripDiacritics(customer.name).includes(needle) || stripDiacritics(customer.code).includes(needle)
    const byPhone = digits !== '' && customer.phone.includes(digits)
    if (!byText && !byPhone) return false
  }
  if (query.group !== 'ALL' && customer.group !== query.group) return false
  if (query.status !== 'ALL' && customer.status !== query.status) return false
  if (query.hasDebt && customer.totalDebt <= 0) return false
  if (query.overdue && customer.overdueDebt <= 0) return false
  if (query.borrowingShell && customer.shellBorrowedCount <= 0) return false
  return true
}

function checkCreditRules(input: CustomerInput): void {
  const errors: FieldErrors = {}
  const { credit, group } = input
  if (credit.allowCredit) {
    if (credit.creditLimit <= 0) errors.creditLimit = 'Hạn mức nợ phải lớn hơn 0.'
    if (group === 'LE' && (credit.collectionPeriodDays === null || credit.collectionPeriodDays > MAX_COLLECTION_PERIOD_DAYS)) {
      errors.collectionPeriodDays = `Kỳ thu nợ khách LE tối đa ${MAX_COLLECTION_PERIOD_DAYS} ngày (BR-11).`
    }
    if (group === 'QUAN' && (credit.paymentDueDays === null || credit.paymentDueDays < 1)) {
      errors.paymentDueDays = 'Khách QUAN cần số ngày thanh toán cho mỗi đơn (BR-12).'
    }
  }
  if (Object.keys(errors).length > 0) throw validationError(errors)
}

function buildAgreedPrice(input: AgreedPriceInput): AgreedPrice {
  const product = MOCK_PRODUCTS.find((item) => item.id === input.productId)
  if (!product) throw validationError({ productId: 'Sản phẩm không tồn tại.' })
  nextPriceNumber += 1
  return {
    id: `demo-gtt-${nextPriceNumber}`,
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
    createdBy: 'Người dùng demo',
  }
}

/** BR-25: giá mới kèm ngày bắt đầu; giá cũ còn mở được đóng lại tới hôm trước, không bị ghi đè hay xóa. */
function applyAgreedPrice(customer: CustomerDetail, input: AgreedPriceInput): void {
  if (customer.group !== 'QUAN') {
    throw businessError('AGREED_PRICE_NOT_ALLOWED', 'Chỉ khách QUAN có giá thỏa thuận; khách LE dùng giá mặc định (BR-06).')
  }
  const today = todayIsoDate()
  if (input.startDate < today) {
    throw validationError({ startDate: 'Ngày bắt đầu không được ở quá khứ.' })
  }
  if (input.endDate !== null && input.endDate < input.startDate) {
    throw validationError({ endDate: 'Ngày hết hiệu lực phải từ ngày bắt đầu trở đi.' })
  }
  const sameProduct = customer.agreedPrices.filter((item) => item.productId === input.productId)
  const closable = sameProduct.filter((item) => item.endDate === null && item.startDate < input.startDate)
  const blocking = sameProduct.filter((item) => !closable.includes(item) && dateRangesOverlap(item, input))
  if (blocking.length > 0) {
    throw validationError({ startDate: 'Trùng khoảng hiệu lực với một mức giá khác của cùng sản phẩm.' })
  }
  for (const item of closable) item.endDate = addDaysIso(input.startDate, -1)
  customer.agreedPrices.push(buildAgreedPrice(input))
  customer.agreedPrices.sort((a, b) => b.startDate.localeCompare(a.startDate))
  customer.updatedAt = new Date().toISOString()
}

export const mockCustomerService: CustomerService = {
  list(query) {
    return delay<Page<CustomerSummary>>(() => {
      const matched = customers()
        .filter((customer) => matchesQuery(customer, query))
        .sort((a, b) => a.code.localeCompare(b.code))
      const start = (query.page - 1) * query.pageSize
      return {
        items: matched.slice(start, start + query.pageSize).map(toSummary),
        total: matched.length,
        page: query.page,
        pageSize: query.pageSize,
      }
    })
  },

  get(customerId) {
    return delay(() => clone(findCustomer(customerId)))
  },

  create(input: CustomerCreateInput) {
    return delay(() => {
      checkCreditRules(input)
      if (input.group === 'LE' && input.agreedPrices.length > 0) {
        throw businessError('AGREED_PRICE_NOT_ALLOWED', 'Chỉ khách QUAN có giá thỏa thuận (BR-06).')
      }
      nextCustomerNumber += 1
      const now = new Date().toISOString()
      const created = buildDetail({
        id: `demo-kh-${nextCustomerNumber}`,
        code: `DEMO-${String(nextCustomerNumber).padStart(4, '0')}`,
        name: input.name,
        contactPerson: input.contactPerson,
        phone: input.phone,
        address: input.address,
        note: input.note,
        group: input.group,
        credit: input.credit,
        shellDeclaration: input.shell,
        createdAt: now,
        updatedAt: now,
      })
      // Chỉ GHI NHẬN thông tin vỏ khách khai báo. Không tự nhập kho vỏ hay tạo nợ vỏ/cọc:
      // việc đó chỉ xảy ra khi hoàn thành đơn đầu tiên (BR-05, BR-17).
      for (const price of input.agreedPrices) applyAgreedPrice(created, price)
      customers().unshift(created)
      return clone(created)
    })
  },

  update(customerId, input) {
    return delay(() => {
      const customer = findCustomer(customerId)
      if (input.group !== customer.group) {
        throw businessError('GROUP_CHANGE_NOT_SUPPORTED', 'Chưa hỗ trợ đổi nhóm khách; quy tắc nghiệp vụ cần được xác nhận.')
      }
      checkCreditRules(input)
      Object.assign(customer, {
        name: input.name,
        contactPerson: input.contactPerson,
        phone: input.phone,
        address: input.address,
        note: input.note,
        credit: input.credit,
        updatedAt: new Date().toISOString(),
      })
      return clone(customer)
    })
  },

  setStatus(customerId, status) {
    return delay(() => {
      const customer = findCustomer(customerId)
      customer.status = status
      customer.updatedAt = new Date().toISOString()
      return clone(customer)
    })
  },

  addAgreedPrice(customerId, input) {
    return delay(() => {
      const customer = findCustomer(customerId)
      applyAgreedPrice(customer, input)
      return clone(customer.agreedPrices)
    })
  },

  endAgreedPrice(customerId, priceId, endDate) {
    return delay(() => {
      const customer = findCustomer(customerId)
      const price = customer.agreedPrices.find((item) => item.id === priceId)
      if (!price) throw new ApiError({ status: 404, code: 'AGREED_PRICE_NOT_FOUND', message: 'Không tìm thấy mức giá thỏa thuận.' })
      if (endDate < price.startDate) throw validationError({ endDate: 'Ngày hết hiệu lực phải từ ngày bắt đầu trở đi.' })
      if (agreedPriceState(price, todayIsoDate()) === 'HET_HAN') {
        throw businessError('AGREED_PRICE_ALREADY_ENDED', 'Mức giá này đã hết hiệu lực.')
      }
      price.endDate = endDate
      customer.updatedAt = new Date().toISOString()
      return clone(customer.agreedPrices)
    })
  },

  listProducts() {
    return delay(() => clone([...MOCK_PRODUCTS]))
  },
}
