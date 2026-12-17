import { normalizeForSearch } from '../../../shared/utils/text'
import {
  PRODUCT_PAGE_SIZES,
  PRODUCT_SORT_KEYS,
  type ProductListQuery,
  type ProductListResult,
  type ProductSortKey,
  type ProductSummary,
} from '../types'

export const DEFAULT_PRODUCT_QUERY: ProductListQuery = {
  q: '',
  categoryId: '',
  brandId: '',
  container: 'ALL',
  status: 'ALL',
  sort: 'code',
  dir: 'asc',
  page: 1,
  pageSize: PRODUCT_PAGE_SIZES[0],
}

const toPositiveInt = (value: string | null, fallback: number) => {
  const parsed = Number.parseInt(value ?? '', 10)
  return Number.isInteger(parsed) && parsed >= 1 ? parsed : fallback
}

/** Đọc bộ lọc từ URL. Giá trị lạ hoặc hỏng rơi về mặc định để link cũ/gõ tay không làm vỡ trang. */
export function parseProductQuery(params: URLSearchParams): ProductListQuery {
  const container = params.get('container')
  const status = params.get('status')
  const sort = params.get('sort')
  const size = toPositiveInt(params.get('size'), DEFAULT_PRODUCT_QUERY.pageSize)
  return {
    q: params.get('q')?.slice(0, 100) ?? '',
    categoryId: params.get('category') ?? '',
    brandId: params.get('brand') ?? '',
    container: container === 'yes' ? 'YES' : container === 'no' ? 'NO' : 'ALL',
    status: status === 'DANG_KINH_DOANH' || status === 'NGUNG_KINH_DOANH' ? status : 'ALL',
    sort: (PRODUCT_SORT_KEYS as readonly string[]).includes(sort ?? '') ? (sort as ProductSortKey) : DEFAULT_PRODUCT_QUERY.sort,
    dir: params.get('dir') === 'desc' ? 'desc' : 'asc',
    page: toPositiveInt(params.get('page'), 1),
    pageSize: (PRODUCT_PAGE_SIZES as readonly number[]).includes(size) ? size : DEFAULT_PRODUCT_QUERY.pageSize,
  }
}

/** Ghi bộ lọc ra URL, bỏ các giá trị mặc định để link ngắn gọn. */
export function toProductSearchParams(query: ProductListQuery): URLSearchParams {
  const params = new URLSearchParams()
  const d = DEFAULT_PRODUCT_QUERY
  if (query.q.trim()) params.set('q', query.q.trim())
  if (query.categoryId) params.set('category', query.categoryId)
  if (query.brandId) params.set('brand', query.brandId)
  if (query.container !== 'ALL') params.set('container', query.container === 'YES' ? 'yes' : 'no')
  if (query.status !== 'ALL') params.set('status', query.status)
  if (query.sort !== d.sort) params.set('sort', query.sort)
  if (query.dir !== d.dir) params.set('dir', query.dir)
  if (query.page !== d.page) params.set('page', String(query.page))
  if (query.pageSize !== d.pageSize) params.set('size', String(query.pageSize))
  return params
}

export function hasActiveFilters(query: ProductListQuery): boolean {
  return Boolean(query.q.trim() || query.categoryId || query.brandId || query.container !== 'ALL' || query.status !== 'ALL')
}

const collator = new Intl.Collator('vi', { sensitivity: 'base', numeric: true })

function compareBy(key: ProductSortKey, a: ProductSummary, b: ProductSummary): number {
  switch (key) {
    case 'code': return collator.compare(a.code, b.code)
    case 'name': return collator.compare(a.name, b.name)
    case 'category': return collator.compare(a.categoryName, b.categoryName)
    case 'brand': return collator.compare(a.brandName, b.brandName)
    case 'unit': return collator.compare(a.unit, b.unit)
    case 'hasContainer': return Number(a.hasContainer) - Number(b.hasContainer)
    case 'price': return (a.currentPrice ?? 0) - (b.currentPrice ?? 0)
    case 'minStock': return (a.effectiveMinStock ?? 0) - (b.effectiveMinStock ?? 0)
    case 'status': return collator.compare(a.status, b.status)
  }
}

/** Lọc, sắp xếp rồi phân trang. Giá/tồn tối thiểu chưa có luôn xếp cuối dù tăng hay giảm dần. */
export function queryProducts(items: readonly ProductSummary[], query: ProductListQuery): ProductListResult {
  const needle = normalizeForSearch(query.q)
  const filtered = items.filter((item) => {
    if (needle && !normalizeForSearch(item.code).includes(needle) && !normalizeForSearch(item.name).includes(needle)) return false
    if (query.categoryId && item.categoryId !== query.categoryId) return false
    if (query.brandId && item.brandId !== query.brandId) return false
    if (query.container === 'YES' && !item.hasContainer) return false
    if (query.container === 'NO' && item.hasContainer) return false
    if (query.status !== 'ALL' && item.status !== query.status) return false
    return true
  })

  const missing = (item: ProductSummary) =>
    (query.sort === 'price' && item.currentPrice === null) || (query.sort === 'minStock' && item.effectiveMinStock === null)
  const direction = query.dir === 'asc' ? 1 : -1
  const sorted = [...filtered].sort((a, b) => {
    const am = missing(a)
    const bm = missing(b)
    if (am !== bm) return am ? 1 : -1
    return compareBy(query.sort, a, b) * direction || collator.compare(a.code, b.code)
  })

  const pageCount = Math.max(1, Math.ceil(sorted.length / query.pageSize))
  const page = Math.min(Math.max(1, query.page), pageCount)
  const start = (page - 1) * query.pageSize
  return { items: sorted.slice(start, start + query.pageSize), total: sorted.length, page, pageSize: query.pageSize }
}
