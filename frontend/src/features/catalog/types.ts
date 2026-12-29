import type { PageResult } from '../../shared/api/types'

export type CatalogStatus = 'ACTIVE' | 'INACTIVE'

export const CATALOG_STATUS_LABELS: Record<CatalogStatus, string> = {
  ACTIVE: 'Đang dùng',
  INACTIVE: 'Ngừng dùng',
}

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
  productCount: number
  updatedAt: string
  warehouse?: WarehouseCode
}

export type Brand = CatalogItem
export type Category = CatalogItem

export interface CatalogInput {
  code: string
  name: string
  description: string
  status: CatalogStatus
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

export const CATALOG_LIMITS = {
  codeMin: 2,
  codeMax: 20,
  nameMax: 100,
  descriptionMax: 255,
} as const
