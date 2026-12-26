export type PartRole =
  | 'MAM_CHIA_LUA'
  | 'DIEU_BEP'
  | 'KIENG_BEP'
  | 'NUT_VAN'
  | 'VAN_DAY_GAS'
  | 'DANH_LUA'
  | 'KHAC'

export const PART_ROLE_LABELS: Record<PartRole, string> = {
  MAM_CHIA_LUA: 'Mâm chia lửa / Miếng đồng',
  DIEU_BEP: 'Điếu bếp / Họng đốt',
  KIENG_BEP: 'Kiềng bếp',
  NUT_VAN: 'Nút vặn bếp',
  VAN_DAY_GAS: 'Van & Dây dẫn gas',
  DANH_LUA: 'Bộ đánh lửa / Sứ đánh lửa',
  KHAC: 'Linh kiện khác',
}

export interface LinkedPart {
  id: string
  code: string
  name: string
  brandName: string
  unit: string
  currentPrice: number | null
  stockFull: number
  effectiveMinStock: number
  status: 'DANG_KINH_DOANH' | 'NGUNG_KINH_DOANH'
  imageUrl?: string | null
  partRole: PartRole
  isUniversal: boolean
  note: string
}

export interface StoveItem {
  id: string
  code: string
  name: string
  brandId: string
  brandName: string
  unit: string
  currentPrice: number | null
  stockFull: number
  effectiveMinStock: number
  status: 'DANG_KINH_DOANH' | 'NGUNG_KINH_DOANH'
  description: string
  imageUrl?: string | null
  dedicatedParts: readonly LinkedPart[]
  universalPartCount: number
}

export interface SparePartItem {
  id: string
  code: string
  name: string
  brandId: string
  brandName: string
  unit: string
  currentPrice: number | null
  stockFull: number
  effectiveMinStock: number
  status: 'DANG_KINH_DOANH' | 'NGUNG_KINH_DOANH'
  description: string
  imageUrl?: string | null
  partRole: PartRole
  isUniversal: boolean
  note: string
  compatibleStoveIds: readonly string[]
  compatibleStoveNames: readonly string[]
}

export interface StoveCatalog {
  stoves: readonly StoveItem[]
  parts: readonly SparePartItem[]
}

export interface LinkCompatibilityInput {
  stoveProductId?: string | null
  partProductId: string
  isUniversal: boolean
  partRole: PartRole
  note?: string
}
