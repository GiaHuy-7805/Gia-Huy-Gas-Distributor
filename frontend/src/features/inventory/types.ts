export type StockCategory = 'GAS_LON' | 'GAS_NHO' | 'GAO' | 'NUOC' | 'BEP_GAS' | 'LINH_KIEN_BEP'

export const CATEGORY_LABELS: Record<StockCategory, string> = {
  GAS_LON: 'Gas lớn',
  GAS_NHO: 'Gas nhỏ',
  GAO: 'Gạo',
  NUOC: 'Nước',
  BEP_GAS: 'Bếp',
  LINH_KIEN_BEP: 'Linh kiện bếp',
}

export const CATEGORY_ORDER: readonly StockCategory[] = ['GAS_LON', 'GAS_NHO', 'GAO', 'NUOC', 'BEP_GAS', 'LINH_KIEN_BEP']

export interface InventoryItem {
  productId: string
  name: string
  brand: string
  category: StockCategory
  unit: string
  hasShell: boolean
  minStock: number
  fullQuantity: number
  emptyShells: number | null
}

export interface InventoryOverview {
  items: readonly InventoryItem[]
}

export type StockBucket = 'FULL' | 'EMPTY'

export type MovementType = 'NHAP' | 'BAN' | 'THU_HOI_VO' | 'DIEU_CHINH' | 'HUY_DON_HOAN_TON'

export const MOVEMENT_TYPES: readonly MovementType[] = ['NHAP', 'BAN', 'THU_HOI_VO', 'DIEU_CHINH', 'HUY_DON_HOAN_TON']

export const MOVEMENT_LABELS: Record<MovementType, string> = {
  NHAP: 'Nhập kho',
  BAN: 'Bán (hoàn thành đơn)',
  THU_HOI_VO: 'Thu hồi vỏ',
  DIEU_CHINH: 'Điều chỉnh',
  HUY_DON_HOAN_TON: 'Hủy đơn hoàn tồn',
}

export interface StockMovement {
  id: string
  occurredAt: string
  type: MovementType
  productId: string
  productName: string
  unit: string
  hasShell: boolean
  fullDelta: number
  emptyDelta: number
  fullAfter?: number
  emptyAfter?: number | null
  actorName: string
  orderCode: string | null
  reference: string | null
  documentDate: string | null
  note: string | null
}

export interface MovementQuery {
  productId?: string
  type?: MovementType
  fromDate?: string
  toDate?: string
  page: number
  pageSize: number
}

export interface MovementPage {
  items: readonly StockMovement[]
  total: number
  page: number
  pageSize: number
}

export interface ReceiveLineInput {
  productId: string
  quantity: number
}

export interface ReceiveStockInput {
  documentDate: string
  reference: string
  note: string
  lines: readonly ReceiveLineInput[]
  requestId?: string
}

export interface AdjustStockInput {
  productId: string
  bucket: StockBucket
  delta: number
  reason: string
  requestId?: string
}
