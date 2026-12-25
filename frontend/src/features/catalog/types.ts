import type { PageResult } from '../../shared/api/types'

/**
 * Thương hiệu và loại hàng (UC-03, BR-01) có cùng cấu trúc: mã, tên, mô tả, trạng thái.
 * Chưa có API/DB backend cho catalog, nên tên trường và mã trạng thái dưới đây là HỢP ĐỒNG DỰ KIẾN
 * của frontend; cần đối chiếu lại khi backend có endpoint thật.
 */
export type CatalogStatus = 'ACTIVE' | 'INACTIVE'

export const CATALOG_STATUS_LABELS: Record<CatalogStatus, string> = {
  ACTIVE: 'Đang dùng',
  INACTIVE: 'Ngừng dùng',
}

/** Ba kho cố định. Mã do frontend đặt tạm, chờ Backend chốt tên field và giá trị. */
export type WarehouseCode = 'KHO_GAS' | 'KHO_GAO' | 'KHO_NUOC'

export const WAREHOUSE_LABELS: Record<WarehouseCode, string> = {
  KHO_GAS: 'Kho Gas',
  KHO_GAO: 'Kho Gạo',
  KHO_NUOC: 'Kho Nước',
}

export interface CatalogItem {
  id: string
  code: string
  name: string
  description: string
  status: CatalogStatus
  /** Số sản phẩm đang tham chiếu tới mục này (backend tính; mock tự gán). */
  productCount: number
  updatedAt: string
  /** Chỉ loại hàng có: kho gắn cố định khi tạo, không đổi được. */
  warehouse?: WarehouseCode
}

export type Brand = CatalogItem
export type Category = CatalogItem

export interface CatalogInput {
  code: string
  name: string
  description: string
  status: CatalogStatus
  /** Bắt buộc khi tạo loại hàng; khi sửa được bỏ trống hoặc phải giữ nguyên. */
  warehouse?: WarehouseCode
}

export type CatalogStatusFilter = CatalogStatus | 'ALL'

export interface CatalogListParams {
  search: string
  status: CatalogStatusFilter
  page: number
  pageSize: number
}

export type { PageResult }

export interface CatalogService {
  list(params: CatalogListParams, signal?: AbortSignal): Promise<PageResult<CatalogItem>>
  create(input: CatalogInput): Promise<CatalogItem>
  update(id: string, input: CatalogInput): Promise<CatalogItem>
  remove(id: string): Promise<void>
}

/** Giới hạn nhập liệu ở giao diện (chưa có ràng buộc từ backend; cần xác nhận khi có API). */
export const CATALOG_LIMITS = {
  codeMin: 2,
  codeMax: 20,
  nameMax: 100,
  descriptionMax: 255,
} as const
