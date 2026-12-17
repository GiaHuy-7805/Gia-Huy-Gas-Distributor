import { ORDER_SHELL_STATUSES, ORDER_STATUSES, PAYMENT_STATUSES, type OrderListQuery, type OrderShellStatus, type OrderSortField, type OrderStatus, type PaymentStatus, type SortDirection } from '../types'

export const DEFAULT_PAGE_SIZE = 20
export const PAGE_SIZE_OPTIONS = [10, 20, 50] as const

const SORT_FIELDS: readonly OrderSortField[] = ['createdAt', 'code', 'customer', 'totalAmount', 'paidAmount', 'debtAmount']

export const DEFAULT_ORDER_QUERY: OrderListQuery = {
  q: '', dateFrom: '', dateTo: '', sellerId: '', shipperId: '', status: '', paymentStatus: '', shellStatus: '',
  sortBy: 'createdAt', sortDir: 'desc', page: 1, pageSize: DEFAULT_PAGE_SIZE,
}

function toPositiveInt(value: string | null, fallback: number): number {
  const parsed = Number.parseInt(value ?? '', 10)
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback
}

function oneOf<T extends string>(value: string | null, allowed: readonly T[]): T | '' {
  return allowed.find((item) => item === value) ?? ''
}

const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/
const toDateKey = (value: string | null) => (value && DATE_KEY.test(value) ? value : '')

/** Địa chỉ URL là nguồn sự thật của bộ lọc: chia sẻ được, nút Quay lại hoạt động. */
export function parseOrderQuery(params: URLSearchParams): OrderListQuery {
  const pageSize = toPositiveInt(params.get('size'), DEFAULT_PAGE_SIZE)
  return {
    q: params.get('q')?.trim() ?? '',
    dateFrom: toDateKey(params.get('from')),
    dateTo: toDateKey(params.get('to')),
    sellerId: params.get('seller') ?? '',
    shipperId: params.get('shipper') ?? '',
    status: oneOf<OrderStatus>(params.get('status'), ORDER_STATUSES),
    paymentStatus: oneOf<PaymentStatus>(params.get('payment'), PAYMENT_STATUSES),
    shellStatus: oneOf<OrderShellStatus>(params.get('shell'), ORDER_SHELL_STATUSES),
    sortBy: oneOf<OrderSortField>(params.get('sort'), SORT_FIELDS) || DEFAULT_ORDER_QUERY.sortBy,
    sortDir: (params.get('dir') === 'asc' ? 'asc' : 'desc') satisfies SortDirection,
    page: toPositiveInt(params.get('page'), 1),
    pageSize: (PAGE_SIZE_OPTIONS as readonly number[]).includes(pageSize) ? pageSize : DEFAULT_PAGE_SIZE,
  }
}

/** Chỉ ghi các giá trị khác mặc định để URL gọn. */
export function toOrderSearchParams(query: OrderListQuery): URLSearchParams {
  const params = new URLSearchParams()
  const set = (key: string, value: string, fallback = '') => {
    if (value !== fallback) params.set(key, value)
  }
  set('q', query.q)
  set('from', query.dateFrom)
  set('to', query.dateTo)
  set('seller', query.sellerId)
  set('shipper', query.shipperId)
  set('status', query.status)
  set('payment', query.paymentStatus)
  set('shell', query.shellStatus)
  set('sort', query.sortBy, DEFAULT_ORDER_QUERY.sortBy)
  set('dir', query.sortDir, DEFAULT_ORDER_QUERY.sortDir)
  set('page', String(query.page), '1')
  set('size', String(query.pageSize), String(DEFAULT_PAGE_SIZE))
  return params
}

/** Số bộ lọc đang bật (không tính sắp xếp/phân trang). */
export function countActiveFilters(query: OrderListQuery): number {
  return [query.q, query.dateFrom, query.dateTo, query.sellerId, query.shipperId, query.status, query.paymentStatus, query.shellStatus].filter(Boolean).length
}
