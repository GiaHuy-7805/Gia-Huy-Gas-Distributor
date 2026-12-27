import { normalizeForSearch } from '../../../shared/utils/text'
import type { Product, ProductCategory } from '../types'

/**
 * Thứ tự ưu tiên hiển thị hàng hóa tại đại lý chuyên Gas:
 * Bình gas luôn lên đầu (12kg phổ biến trước, 45kg công nghiệp ngay sau), tiếp đến Nước, Gạo, Bếp và Linh kiện.
 */
export const ORDER_PRODUCT_CATEGORY_PRIORITY: Record<ProductCategory, number> = {
  GAS_NHO: 1,
  GAS_LON: 2,
  NUOC: 3,
  GAO: 4,
  BEP_GAS: 5,
  LINH_KIEN_BEP: 6,
}

const NON_GAS_QUERY_HINTS = [
  'bep',
  'van',
  'day',
  'kieng',
  'mam',
  'dieu',
  'nut',
  'linh kien',
  'danh lua',
  'khay',
  'phu kien',
]

export function isGasProduct(product: Pick<Product, 'category' | 'hasContainer'>): boolean {
  return product.category === 'GAS_NHO' || product.category === 'GAS_LON' || product.hasContainer
}

/**
 * Khi người dùng gõ "gas" (hoặc "gas 12", "gas 45", "gas petrolimex"...)
 * mà không nhắc tới bếp hay linh kiện -> chỉ hiển thị sản phẩm Gas, tuyệt đối không lẫn bếp/phụ kiện.
 */
export function isGasOnlyQuery(rawQuery: string): boolean {
  const q = normalizeForSearch(rawQuery)
  if (!q) return false
  const startsWithGas = q === 'gas' || q.startsWith('gas ') || q.startsWith('gas12') || q.startsWith('gas45') || q.startsWith('gas-')
  if (!startsWithGas) return false
  return !NON_GAS_QUERY_HINTS.some((hint) => q.includes(hint))
}

const viCollator = new Intl.Collator('vi', { sensitivity: 'base', numeric: true })

export function sortOrderProductsGasFirst(products: readonly Product[]): Product[] {
  return [...products].sort((a, b) => {
    const priorityDiff =
      (ORDER_PRODUCT_CATEGORY_PRIORITY[a.category] ?? 99) -
      (ORDER_PRODUCT_CATEGORY_PRIORITY[b.category] ?? 99)
    if (priorityDiff !== 0) return priorityDiff
    return viCollator.compare(a.name, b.name)
  })
}

export function filterAndSortOrderProducts(products: readonly Product[], rawQuery: string): Product[] {
  const filtered = isGasOnlyQuery(rawQuery) ? products.filter(isGasProduct) : products
  return sortOrderProductsGasFirst(filtered)
}
