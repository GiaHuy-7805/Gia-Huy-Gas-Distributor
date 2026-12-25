import { SEED_SAMPLE_DATA } from '../../../shared/config/seedData'
import { ApiError } from '../../../shared/api/ApiError'
import { getVietnamDateKey, shiftDateKey } from '../../../shared/utils/format'
import { DEMO_BRANDS, DEMO_CATEGORIES, buildRealisticProducts } from '../../../shared/mocks/realisticDemoData'
import { getOrderStore } from '../../orders/mocks/orderStore'
import type { ProductCategory } from '../../orders/types'
import { getCurrentPrice, getNextPrice, validateNewPrice } from '../lib/priceHistory'
import { queryProducts } from '../lib/productQuery'
import {
  SEED_BRANDS, SEED_CATEGORIES, SEED_DEFAULT_MIN_STOCK, buildSeedProducts, type ProductRecord,
} from '../mocks/productMockData'
import type { CreateProductInput, ProductDetail, ProductFieldErrors, ProductStatus, ProductSummary, UpdateProductInput } from '../types'
import type { ProductService } from './productService'

const LATENCY_MS = 200
const wait = () => new Promise<void>((resolve) => window.setTimeout(resolve, LATENCY_MS))

/**
 * Adapter MOCK: mô phỏng backend trong bộ nhớ (mất khi tải lại). Nó kiểm tra lại mã trùng, ràng buộc
 * khóa mã/cờ co_vo khi đã có giao dịch, chặn xóa sản phẩm có giao dịch và lịch sử giá, như backend thật
 * phải làm. Mock KHÔNG kiểm tra quyền vì không có token: quyền thật do backend thực thi.
 */
export function createMockProductService(): ProductService {
  const categories = SEED_SAMPLE_DATA
    ? SEED_CATEGORIES
    : DEMO_CATEGORIES.map((c) => ({ id: c.id, code: c.code, name: c.name }))
  const brands = SEED_SAMPLE_DATA
    ? SEED_BRANDS
    : DEMO_BRANDS.map((b) => ({ id: b.id, name: b.name }))
  const defaultMinStock: Readonly<Record<string, number>> = SEED_SAMPLE_DATA
    ? SEED_DEFAULT_MIN_STOCK
    : { 'cat-gas-lon': 10, 'cat-gas-nho': 10, 'cat-gao': 10, 'cat-nuoc': 10 }

  const records: ProductRecord[] = SEED_SAMPLE_DATA
    ? buildSeedProducts()
    : (() => {
        const today = getVietnamDateKey()
        const oldDate = shiftDateKey(today, -95)
        const curDate = shiftDateKey(today, -20)
        const created = `${shiftDateKey(today, -240)}T08:00:00+07:00`
        let pSeq = 0
        return buildRealisticProducts().map((p) => ({
          id: p.id,
          code: p.code,
          name: p.name,
          categoryId: p.categoryId,
          brandId: p.brandId,
          description: p.description,
          unit: p.unit,
          hasContainer: p.hasContainer,
          status: 'DANG_KINH_DOANH' as const,
          minStock: 10,
          priceHistory: [
            ...(p.oldPrice
              ? [{ id: `pr-${(pSeq += 1)}`, price: p.oldPrice, validFrom: oldDate, createdAt: `${oldDate}T08:00:00+07:00`, createdBy: 'Quản trị viên', note: 'Giá niêm yết đợt trước' }]
              : []),
            { id: `pr-${(pSeq += 1)}`, price: p.defaultPrice, validFrom: curDate, createdAt: `${curDate}T08:00:00+07:00`, createdBy: 'Quản trị viên', note: 'Giá bán lẻ hiện hành 2026' },
          ],
          stock: { full: p.stockFull, empty: p.stockEmpty },
          hasTransactions: true,
          createdAt: created,
          updatedAt: `${curDate}T08:00:00+07:00`,
        }))
      })()
  let sequence = records.length
  let priceSequence = 1000

  const find = (id: string): ProductRecord => {
    const record = records.find((item) => item.id === id)
    if (!record) throw new ApiError({ status: 404, code: 'PRODUCT_NOT_FOUND', message: 'Không tìm thấy sản phẩm.' })
    return record
  }
  const fieldError = (fieldErrors: ProductFieldErrors, message = 'Dữ liệu chưa hợp lệ.') =>
    new ApiError({ status: 422, code: 'VALIDATION_ERROR', message, fieldErrors: fieldErrors as Record<string, string> })

  const categoryName = (id: string) => categories.find((c) => c.id === id)?.name ?? ''
  const categoryCode = (id: string): ProductCategory =>
    (categories.find((c) => c.id === id)?.code as ProductCategory | undefined) ?? 'GAS_NHO'
  const brandName = (id: string) => brands.find((b) => b.id === id)?.name ?? ''

  /** Đồng bộ sản phẩm sang kho đơn hàng/kho dùng chung (Task 06-C): tạo/sửa/đặt giá ở Sản phẩm hiện ngay ở Tạo đơn và Kho. */
  const syncToOrderStore = (record: ProductRecord) => {
    const store = getOrderStore()
    const today = getVietnamDateKey()
    const current = getCurrentPrice(record.priceHistory, today)
    const idx = store.products.findIndex((item) => item.id === record.id || item.code === record.code)
    if (record.status === 'NGUNG_KINH_DOANH') {
      if (idx >= 0 && !record.hasTransactions) store.products.splice(idx, 1)
      return
    }
    const existing = idx >= 0 ? store.products[idx] : undefined
    const synced = {
      id: existing?.id ?? record.id,
      code: record.code,
      name: record.name,
      brand: brandName(record.brandId),
      category: categoryCode(record.categoryId),
      unit: record.unit,
      defaultPrice: current?.price ?? existing?.defaultPrice ?? 0,
      hasContainer: record.hasContainer,
      stockFull: existing?.stockFull ?? record.stock.full,
      stockEmpty: record.hasContainer ? (existing?.stockEmpty ?? record.stock.empty ?? 0) : null,
    }
    if (idx >= 0) store.products[idx] = synced
    else store.products.push(synced)
  }

  const toSummary = (record: ProductRecord): ProductSummary => {
    const today = getVietnamDateKey()
    const current = getCurrentPrice(record.priceHistory, today)
    const next = getNextPrice(record.priceHistory, today)
    return {
      id: record.id, code: record.code, name: record.name,
      categoryId: record.categoryId, categoryName: categoryName(record.categoryId),
      brandId: record.brandId, brandName: brandName(record.brandId),
      unit: record.unit, hasContainer: record.hasContainer, status: record.status,
      currentPrice: current?.price ?? null,
      nextPrice: next ? { price: next.price, validFrom: next.validFrom } : null,
      minStock: record.minStock,
      effectiveMinStock: record.minStock ?? defaultMinStock[record.categoryId] ?? null,
    }
  }
  const toDetail = (record: ProductRecord): ProductDetail => ({
    ...toSummary(record),
    description: record.description,
    priceHistory: record.priceHistory.map((entry) => ({ ...entry })),
    stock: { ...record.stock },
    hasTransactions: record.hasTransactions,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  })

  const checkReferences = (input: Pick<CreateProductInput, 'categoryId' | 'brandId' | 'code'>, selfId?: string) => {
    const errors: ProductFieldErrors = {}
    if (!categories.some((c) => c.id === input.categoryId)) errors.categoryId = 'Loại hàng không tồn tại.'
    if (!brands.some((b) => b.id === input.brandId)) errors.brandId = 'Thương hiệu không tồn tại.'
    if (records.some((r) => r.id !== selfId && r.code.toLowerCase() === input.code.trim().toLowerCase())) {
      errors.code = 'Mã sản phẩm đã tồn tại.'
    }
    return errors
  }

  return {
    async getCatalog() {
      await wait()
      return { categories: [...categories], brands: [...brands], defaultMinStockByCategory: { ...defaultMinStock } }
    },

    async listProducts(query) {
      await wait()
      return queryProducts(records.map(toSummary), query)
    },

    async getProduct(productId) {
      await wait()
      return toDetail(find(productId))
    },

    async createProduct(input) {
      await wait()
      const errors = checkReferences(input)
      const today = getVietnamDateKey()
      if (input.initialPrice) {
        const priceErrors = validateNewPrice(input.initialPrice, [], today)
        if (priceErrors.price) errors.initialPrice = priceErrors.price
        if (priceErrors.validFrom) errors.priceStartDate = priceErrors.validFrom
      }
      if (Object.keys(errors).length > 0) throw fieldError(errors)

      sequence += 1
      const now = new Date().toISOString()
      const record: ProductRecord = {
        id: `p-new-${sequence}`,
        code: input.code.trim(), name: input.name.trim(), categoryId: input.categoryId, brandId: input.brandId,
        description: input.description, unit: input.unit, hasContainer: input.hasContainer, status: input.status,
        minStock: input.minStock ?? null,
        priceHistory: input.initialPrice
          ? [{ id: `pr-${(priceSequence += 1)}`, price: input.initialPrice.price, validFrom: input.initialPrice.validFrom, createdAt: now, createdBy: 'Người dùng', note: 'Giá khởi tạo' }]
          : [],
        // Tồn bắt đầu bằng 0: tồn chỉ thay đổi qua nhập kho/bán/thu vỏ/điều chỉnh (BR-03), không nhập ở đây.
        stock: { full: 0, empty: input.hasContainer ? 0 : null },
        hasTransactions: false,
        createdAt: now, updatedAt: now,
      }
      records.push(record)
      syncToOrderStore(record)
      return toDetail(record)
    },

    async updateProduct(productId, input: UpdateProductInput) {
      await wait()
      const record = find(productId)
      const errors = checkReferences(input, productId)
      if (record.hasTransactions && input.code.trim() !== record.code) {
        errors.code = 'Sản phẩm đã có giao dịch, không đổi được mã.'
      }
      if (record.hasTransactions && input.hasContainer !== record.hasContainer) {
        errors.hasContainer = 'Sản phẩm đã có giao dịch, không đổi được cờ có vỏ vì sẽ làm sai lịch sử tồn bình đầy/vỏ rỗng.'
      }
      if (Object.keys(errors).length > 0) throw fieldError(errors)

      record.code = input.code.trim()
      record.name = input.name.trim()
      record.categoryId = input.categoryId
      record.brandId = input.brandId
      record.description = input.description
      record.unit = input.unit
      record.status = input.status
      if (input.minStock !== undefined) record.minStock = input.minStock
      if (input.hasContainer !== record.hasContainer) {
        record.hasContainer = input.hasContainer
        record.stock = { full: record.stock.full, empty: input.hasContainer ? 0 : null }
      }
      record.updatedAt = new Date().toISOString()
      syncToOrderStore(record)
      return toDetail(record)
    },

    async setProductStatus(productId, status: ProductStatus) {
      await wait()
      const record = find(productId)
      record.status = status
      record.updatedAt = new Date().toISOString()
      syncToOrderStore(record)
      return toDetail(record)
    },

    async schedulePrice(productId, input) {
      await wait()
      const record = find(productId)
      const errors = validateNewPrice(input, record.priceHistory, getVietnamDateKey())
      if (errors.price || errors.validFrom) {
        throw new ApiError({
          status: 422, code: 'VALIDATION_ERROR', message: 'Mức giá mới chưa hợp lệ.',
          fieldErrors: { ...(errors.price ? { price: errors.price } : {}), ...(errors.validFrom ? { validFrom: errors.validFrom } : {}) },
        })
      }
      // Chỉ THÊM mức mới; mức cũ giữ nguyên trong lịch sử (BR-25).
      record.priceHistory.push({
        id: `pr-${(priceSequence += 1)}`, price: input.price, validFrom: input.validFrom,
        createdAt: new Date().toISOString(), createdBy: 'Chủ cửa hàng', note: input.note.trim(),
      })
      record.updatedAt = new Date().toISOString()
      syncToOrderStore(record)
      return toDetail(record)
    },

    async deleteProduct(productId) {
      await wait()
      const record = find(productId)
      if (record.hasTransactions) {
        throw new ApiError({
          status: 409, code: 'PRODUCT_HAS_TRANSACTIONS',
          message: 'Sản phẩm đã có giao dịch nên không thể xóa. Hãy chuyển sang ngừng kinh doanh để giữ lịch sử.',
        })
      }
      records.splice(records.indexOf(record), 1)
      const orderProducts = getOrderStore().products
      const idx = orderProducts.findIndex((item) => item.id === record.id || item.code === record.code)
      if (idx >= 0) orderProducts.splice(idx, 1)
    },
  }
}
