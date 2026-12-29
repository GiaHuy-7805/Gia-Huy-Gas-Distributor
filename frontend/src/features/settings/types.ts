import type { ShellBuybackCondition, ShellSize } from '../orders/types'

export type SettingsTabId = 'store' | 'prices' | 'delivery' | 'parameters' | 'catalogs'

export interface ChangeLine {
  label: string
  before: string
  after: string
}

export type PaperSize = 'K80' | 'K58' | 'A5' | 'A4'

export interface StoreProfile {
  name: string
  address: string
  phone: string
  taxCode: string
  invoiceFooter: string
  paperSize: PaperSize
}

export interface PriceVersion {
  id: string
  price: number
  effectiveFrom: string
  createdBy: string
  createdAt: string
  note?: string
}

export interface ProductPriceRow {
  productId: string
  productName: string
  categoryName: string
  brandName: string
  hasContainer: boolean
  currentPrice: number
  currentEffectiveFrom: string
  nextPrice: { price: number; effectiveFrom: string } | null
}

export interface SchedulePriceInput {
  price: number
  effectiveFrom: string
  note: string
}

export interface PriceHistory {
  productName: string
  versions: readonly PriceVersion[]
}

export interface MinStockRule {
  categoryId: string
  categoryName: string
  minQuantity: number | null
}

export interface ShellPricingDraft {
  salePrice: Record<ShellSize, number | null>
  buyback: Record<ShellBuybackCondition, Record<ShellSize, number | null>>
}

export interface SystemParameters {
  shellPricing: ShellPricingDraft
  defaultDebtLimit: number | null
  defaultDebtCycleDays: number | null
  debtReminderDays: number | null
  minStockByCategory: readonly MinStockRule[]
}

export interface PaymentMethod {
  id: string
  name: string
  active: boolean
  locked?: boolean
}

export type CustomerGroupCode = 'LE' | 'QUAN'

export interface CustomerGroup {
  code: CustomerGroupCode
  description: string
}

export interface EditableCatalogs {
  paymentMethods: readonly PaymentMethod[]
  customerGroups: readonly CustomerGroup[]
}

export interface ReadonlyCatalogs {
  productCategories: readonly string[]
}

export interface CatalogsPayload {
  editable: EditableCatalogs
  readonly: ReadonlyCatalogs
}