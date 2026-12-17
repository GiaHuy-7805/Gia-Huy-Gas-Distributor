import type { InvoiceListQuery, InvoiceSortField } from '../types'

export const DEFAULT_PAGE_SIZE = 20
export const PAGE_SIZE_OPTIONS = [10, 20, 50] as const
const SORT_FIELDS: readonly InvoiceSortField[] = ['issuedAt', 'number', 'totalAmount']

export const DEFAULT_INVOICE_QUERY: InvoiceListQuery = {
  q: '', dateFrom: '', dateTo: '', sellerId: '', sortBy: 'issuedAt', sortDir: 'desc', page: 1, pageSize: DEFAULT_PAGE_SIZE,
}

const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/
const toDateKey = (value: string | null) => (value && DATE_KEY.test(value) ? value : '')
const toPositiveInt = (value: string | null, fallback: number) => {
  const parsed = Number.parseInt(value ?? '', 10)
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback
}

/** Địa chỉ URL là nguồn sự thật của bộ lọc (chia sẻ được, nút Quay lại dùng được). */
export function parseInvoiceQuery(params: URLSearchParams): InvoiceListQuery {
  const size = toPositiveInt(params.get('size'), DEFAULT_PAGE_SIZE)
  const sort = params.get('sort')
  return {
    q: params.get('q')?.trim() ?? '',
    dateFrom: toDateKey(params.get('from')),
    dateTo: toDateKey(params.get('to')),
    sellerId: params.get('seller') ?? '',
    sortBy: SORT_FIELDS.find((field) => field === sort) ?? DEFAULT_INVOICE_QUERY.sortBy,
    sortDir: params.get('dir') === 'asc' ? 'asc' : 'desc',
    page: toPositiveInt(params.get('page'), 1),
    pageSize: (PAGE_SIZE_OPTIONS as readonly number[]).includes(size) ? size : DEFAULT_PAGE_SIZE,
  }
}

export function toInvoiceSearchParams(query: InvoiceListQuery): URLSearchParams {
  const params = new URLSearchParams()
  const set = (key: string, value: string, fallback = '') => {
    if (value !== fallback) params.set(key, value)
  }
  set('q', query.q)
  set('from', query.dateFrom)
  set('to', query.dateTo)
  set('seller', query.sellerId)
  set('sort', query.sortBy, DEFAULT_INVOICE_QUERY.sortBy)
  set('dir', query.sortDir, DEFAULT_INVOICE_QUERY.sortDir)
  set('page', String(query.page), '1')
  set('size', String(query.pageSize), String(DEFAULT_PAGE_SIZE))
  return params
}

export const countActiveInvoiceFilters = (query: InvoiceListQuery) =>
  [query.q, query.dateFrom, query.dateTo, query.sellerId].filter(Boolean).length
