import type { DeliveryMode, ProductCategory } from '../types'

export const PRODUCT_CATEGORY_LABELS: Record<ProductCategory, string> = {
  GAS_LON: 'Gas lớn',
  GAS_NHO: 'Gas nhỏ',
  GAO: 'Gạo',
  NUOC: 'Nước',
}

export const DELIVERY_MODE_LABELS: Record<DeliveryMode, string> = {
  PICKUP: 'Mua tại cửa hàng',
  DELIVERY: 'Giao tận nơi',
}
