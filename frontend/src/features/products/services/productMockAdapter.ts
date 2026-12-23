import { SEED_SAMPLE_DATA } from '../../../shared/config/seedData'
import { ApiError } from '../../../shared/api/ApiError'
import { getVietnamDateKey } from '../../../shared/utils/format'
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
  const records: ProductRecord[] = SEED_SAMPLE_DATA
    ? buildSeedProducts()
    : buildSeedProducts().map((r) => ({ ...r, stock: { full: 0, empty: r.stock.empty === null ? null : 0 } }))
  let sequence = records.length
  let priceSequence = 1000

  const find = (id: string): ProductRecord => {
    const record = records.find((item) => item.id === id)
    if (!record) throw new ApiError({ status: 404, code: 'PRODUCT_NOT_FOUND', message: 'Không tìm thấy sản phẩm.' })
    return record
  }
  const fieldError = (fieldErrors: ProductFieldErrors, message = 'Dữ liệu chưa hợp lệ.') =>
    new ApiError({ status: 422, code: 'VALIDATION_ERROR', message, fieldErrors: fieldErrors as Record<string, string> })

  const categoryName = (id: string) => SEED_CATEGORIES.find((c) => c.id === id)?.name ?? ''
  const brandName = (id: string) => SEED_BRANDS.find((b) => b.id === id)?.name ?? ''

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
      effectiveMinStock: record.minStock ?? SEED_DEFAULT_MIN_STOCK[record.categoryId] ?? null,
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
    if (!SEED_CATEGORIES.some((c) => c.id === input.categoryId)) errors.categoryId = 'Loại hàng không tồn tại.'
    if (!SEED_BRANDS.some((b) => b.id === input.brandId)) errors.brandId = 'Thương hiệu không tồn tại.'
    if (records.some((r) => r.id !== selfId && r.code.toLowerCase() === input.code.trim().toLowerCase())) {
      errors.code = 'Mã sản phẩm đã tồn tại.'
    }
    return errors
  }

  return {
    async getCatalog() {
      await wait()
      return { categories: [...SEED_CATEGORIES], brands: [...SEED_BRANDS], defaultMinStockByCategory: { ...SEED_DEFAULT_MIN_STOCK } }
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
          ? [{ id: `pr-${(priceSequence += 1)}`, price: input.initialPrice.price, validFrom: input.initialPrice.validFrom, createdAt: now, createdBy: 'Người dùng demo', note: 'Giá khởi tạo' }]
          : [],
        // Tồn bắt đầu bằng 0: tồn chỉ thay đổi qua nhập kho/bán/thu vỏ/điều chỉnh (BR-03), không nhập ở đây.
        stock: { full: 0, empty: input.hasContainer ? 0 : null },
        hasTransactions: false,
        createdAt: now, updatedAt: now,
      }
      records.push(record)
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
      return toDetail(record)
    },

    async setProductStatus(productId, status: ProductStatus) {
      await wait()
      const record = find(productId)
      record.status = status
      record.updatedAt = new Date().toISOString()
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
        createdAt: new Date().toISOString(), createdBy: 'Chủ cửa hàng (demo)', note: input.note.trim(),
      })
      record.updatedAt = new Date().toISOString()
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
    },
  }
}
