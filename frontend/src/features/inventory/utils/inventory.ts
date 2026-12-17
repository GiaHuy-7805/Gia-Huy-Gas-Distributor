import { CATEGORY_ORDER, type InventoryItem, type StockBucket, type StockCategory, type StockMovement } from '../types'

/* ------------------------------------------------------------------ Trạng thái tồn & gợi ý nhập (BR-22) */

export type StockStatus = 'OUT' | 'LOW' | 'OK'

/** `OUT`: hết (0). `LOW`: còn nhưng dưới mức tối thiểu. Mức tối thiểu áp dụng cho bình đầy / số lượng hàng. */
export function stockStatus(item: Pick<InventoryItem, 'fullQuantity' | 'minStock'>): StockStatus {
  if (item.fullQuantity <= 0) return 'OUT'
  return item.fullQuantity < item.minStock ? 'LOW' : 'OK'
}

/** Số cần nhập thêm để chạm mức tối thiểu. Đây là gợi ý tối thiểu, không phải quy tắc đặt hàng. */
export function shortfall(item: Pick<InventoryItem, 'fullQuantity' | 'minStock'>): number {
  return Math.max(0, item.minStock - item.fullQuantity)
}

export function needsRestock(item: Pick<InventoryItem, 'fullQuantity' | 'minStock'>): boolean {
  return stockStatus(item) !== 'OK' && item.minStock > 0
}

export interface InventorySummary {
  productCount: number
  restockCount: number
  gasFullQuantity: number
  gasEmptyShells: number
}

export function summarizeInventory(items: readonly InventoryItem[]): InventorySummary {
  return items.reduce<InventorySummary>(
    (total, item) => ({
      productCount: total.productCount + 1,
      restockCount: total.restockCount + (needsRestock(item) ? 1 : 0),
      gasFullQuantity: total.gasFullQuantity + (item.hasShell ? item.fullQuantity : 0),
      gasEmptyShells: total.gasEmptyShells + (item.emptyShells ?? 0),
    }),
    { productCount: 0, restockCount: 0, gasFullQuantity: 0, gasEmptyShells: 0 },
  )
}

/* ------------------------------------------------------------------ Lọc & nhóm */

export interface InventoryFilters {
  search: string
  category: StockCategory | null
  restockOnly: boolean
}

export const EMPTY_INVENTORY_FILTERS: InventoryFilters = { search: '', category: null, restockOnly: false }

export function normalizeText(text: string): string {
  return text.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd')
}

export function filterInventory(items: readonly InventoryItem[], filters: InventoryFilters): InventoryItem[] {
  const tokens = normalizeText(filters.search).split(/\s+/).filter(Boolean)
  return items.filter((item) => {
    if (filters.category && item.category !== filters.category) return false
    if (filters.restockOnly && !needsRestock(item)) return false
    if (tokens.length === 0) return true
    const haystack = normalizeText(`${item.name} ${item.brand}`)
    return tokens.every((token) => haystack.includes(token))
  })
}

export interface CategoryGroup {
  category: StockCategory
  items: InventoryItem[]
}

/** Nhóm theo loại hàng theo thứ tự cố định, bỏ nhóm rỗng; trong nhóm xếp theo thương hiệu rồi tên. */
export function groupByCategory(items: readonly InventoryItem[]): CategoryGroup[] {
  return CATEGORY_ORDER.map((category) => ({
    category,
    items: items
      .filter((item) => item.category === category)
      .sort((a, b) => a.brand.localeCompare(b.brand, 'vi') || a.name.localeCompare(b.name, 'vi')),
  })).filter((group) => group.items.length > 0)
}

/* ------------------------------------------------------------------ Xem trước thay đổi & chặn tồn âm (BR-04) */

export interface StockPreview {
  before: number
  after: number
  negative: boolean
}

export function bucketQuantity(item: InventoryItem, bucket: StockBucket): number {
  return bucket === 'EMPTY' ? (item.emptyShells ?? 0) : item.fullQuantity
}

/** Chỉ để phản hồi sớm trên giao diện; backend kiểm tra lại và là nguồn quyết định. */
export function previewChange(item: InventoryItem, bucket: StockBucket, delta: number): StockPreview {
  const before = bucketQuantity(item, bucket)
  const after = before + delta
  return { before, after, negative: after < 0 }
}

export const MAX_QUANTITY = 100_000

/** Đọc số nguyên dương từ ô nhập; trả `null` nếu rỗng, có chữ, số lẻ, 0, âm hoặc quá lớn. */
export function parsePositiveInt(text: string): number | null {
  const trimmed = text.trim()
  if (!/^\d+$/.test(trimmed)) return null
  const value = Number(trimmed)
  return value > 0 && value <= MAX_QUANTITY ? value : null
}

export const MIN_REASON_LENGTH = 10

export interface AdjustmentErrors {
  quantity?: string
  reason?: string
  stock?: string
}

export type AdjustDirection = 'INCREASE' | 'DECREASE'

export function validateAdjustment(
  item: InventoryItem,
  bucket: StockBucket,
  direction: AdjustDirection,
  quantityText: string,
  reason: string,
): { errors: AdjustmentErrors; delta: number | null; preview: StockPreview | null } {
  const errors: AdjustmentErrors = {}
  const quantity = parsePositiveInt(quantityText)
  if (quantity === null) errors.quantity = `Nhập số nguyên từ 1 đến ${MAX_QUANTITY.toLocaleString('vi-VN')}.`
  if (reason.trim().length < MIN_REASON_LENGTH) errors.reason = `Bắt buộc nhập lý do, tối thiểu ${MIN_REASON_LENGTH} ký tự.`
  if (bucket === 'EMPTY' && !item.hasShell) errors.quantity = 'Sản phẩm này không có vỏ.'

  const delta = quantity === null ? null : direction === 'INCREASE' ? quantity : -quantity
  const preview = delta === null ? null : previewChange(item, bucket, delta)
  if (preview?.negative) errors.stock = `Tồn không được âm: hiện còn ${preview.before}, giảm ${-(delta ?? 0)} sẽ còn ${preview.after}.`
  return { errors, delta, preview }
}

export interface ReceiveDraftLine {
  key: string
  productId: string
  quantity: string
}

export interface ReceiveLineError {
  productId?: string
  quantity?: string
}

export interface ReceiveValidation {
  lineErrors: Record<string, ReceiveLineError>
  dateError?: string
  formError?: string
  valid: boolean
}

export function validateReceive(lines: readonly ReceiveDraftLine[], documentDate: string, today: string): ReceiveValidation {
  const lineErrors: Record<string, ReceiveLineError> = {}
  const seen = new Set<string>()
  for (const line of lines) {
    const error: ReceiveLineError = {}
    if (!line.productId) error.productId = 'Chọn sản phẩm.'
    else if (seen.has(line.productId)) error.productId = 'Sản phẩm đã có ở dòng khác. Gộp số lượng vào một dòng.'
    else seen.add(line.productId)
    if (parsePositiveInt(line.quantity) === null) error.quantity = `Nhập số nguyên từ 1 đến ${MAX_QUANTITY.toLocaleString('vi-VN')}.`
    if (error.productId || error.quantity) lineErrors[line.key] = error
  }
  const dateError = !/^\d{4}-\d{2}-\d{2}$/.test(documentDate) ? 'Chọn ngày nhập.' : documentDate > today ? 'Ngày nhập không được ở tương lai.' : undefined
  const formError = lines.length === 0 ? 'Thêm ít nhất một dòng hàng.' : undefined
  return { lineErrors, dateError, formError, valid: Object.keys(lineErrors).length === 0 && !dateError && !formError }
}

/* ------------------------------------------------------------------ Hiển thị phát sinh */

export interface MovementChange {
  bucket: StockBucket
  label: string
  delta: number
  /** Chỉ có khi backend trả tồn sau. */
  before?: number
  after?: number
}

/** Các nhóm tồn bị đổi bởi một phát sinh (bỏ nhóm không đổi). Tồn trước = tồn sau − thay đổi. */
export function movementChanges(movement: StockMovement): MovementChange[] {
  const changes: MovementChange[] = []
  if (movement.fullDelta !== 0) {
    const after = movement.fullAfter
    changes.push({
      bucket: 'FULL',
      label: movement.hasShell ? 'bình đầy' : movement.unit,
      delta: movement.fullDelta,
      after,
      before: after === undefined ? undefined : after - movement.fullDelta,
    })
  }
  if (movement.emptyDelta !== 0) {
    const after = movement.emptyAfter ?? undefined
    changes.push({
      bucket: 'EMPTY',
      label: 'vỏ rỗng',
      delta: movement.emptyDelta,
      after,
      before: after === undefined ? undefined : after - movement.emptyDelta,
    })
  }
  return changes
}

/** `+3` hoặc `−2` (dấu trừ thật để dễ đọc). */
export function formatSignedQuantity(value: number): string {
  return value > 0 ? `+${value.toLocaleString('vi-VN')}` : value < 0 ? `−${Math.abs(value).toLocaleString('vi-VN')}` : '0'
}
