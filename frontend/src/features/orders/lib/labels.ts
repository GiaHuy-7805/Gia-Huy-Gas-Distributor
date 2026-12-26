import type { DeliveryMode, ProductCategory } from '../types'

export const PRODUCT_CATEGORY_LABELS: Record<ProductCategory, string> = {
  GAS_LON: 'Gas lớn',
  GAS_NHO: 'Gas nhỏ',
  GAO: 'Gạo',
  NUOC: 'Nước',
  BEP_GAS: 'Bếp gas',
  LINH_KIEN_BEP: 'Linh kiện bếp',
}

export const DELIVERY_MODE_LABELS: Record<DeliveryMode, string> = {
  PICKUP: 'Mua tại cửa hàng',
  DELIVERY: 'Giao tận nơi',
}

/** Nhãn trạng thái vỏ. `MUA_VO` chưa có trong StatusBadge dùng chung nên module này tự hiển thị. */
export const SHELL_STATUS_LABELS = {
  CHUA_XAC_NHAN: 'Chưa xác nhận vỏ',
  MUA_VO: 'Mua vỏ',
  DA_THU: 'Đã thu vỏ (đổi)',
  MUON_VO: 'Mượn vỏ',
} as const
