import type { Product } from '../orders/types'
import type { InventoryItem, StockCategory } from './types'

export const DEFAULT_MIN_STOCK: Readonly<Record<StockCategory, number>> = {
  GAS_LON: 20,
  GAS_NHO: 15,
  GAO: 10,
  NUOC: 10,
  BEP_GAS: 3,
  LINH_KIEN_BEP: 10,
}

export function inventoryItemOf(product: Product): InventoryItem {
  return {
    productId: product.id,
    name: product.name,
    brand: product.brand,
    category: product.category,
    unit: product.unit,
    hasShell: product.hasContainer,
    minStock: DEFAULT_MIN_STOCK[product.category],
    fullQuantity: product.stockFull,
    emptyShells: product.hasContainer ? (product.stockEmpty ?? 0) : null,
  }
}
