import { ApiError } from '../../../shared/api/ApiError'
import { findMockStaffById, MOCK_STAFF } from '../../../shared/mocks/mockDirectory'
import { getVietnamDateKey } from '../../../shared/utils/format'
import { normalizeForSearch } from '../../../shared/utils/text'
import { validateOrder } from '../lib/calculator'
import { PRODUCT_CATEGORY_LABELS } from '../lib/labels'
import { filterAndSortOrderProducts } from '../lib/productSearch'
import { createDraftOrder } from '../mocks/draftOrder'
import { getOrderStore } from '../mocks/orderStore'
import type { Customer, DraftLine, Product } from '../types'
import { requireShipper } from './mockOrderService'
import type { OrderService } from './orderService'

const LATENCY_MS = 220
const wait = () => new Promise<void>((resolve) => window.setTimeout(resolve, LATENCY_MS))

/**
 * Adapter MOCK: mô phỏng backend bằng bộ nhớ trong trình duyệt (mất khi tải lại trang).
 * Đọc khách, sản phẩm từ KHO CHUNG `orderStore` (cùng kho với Danh sách đơn) và ghi đơn vừa tạo vào đó dưới dạng
 * ĐƠN NHÁP: chưa thanh toán, chưa xác nhận vỏ, chưa có nợ, chưa có hóa đơn chính thức, chưa trừ tồn.
 * Kiểm tra lại quyền ADMIN/MANAGER, khách, sản phẩm, số lượng và tồn như backend thật phải làm. Mã lỗi là giả định.
 */
export function createMockOrderService(): OrderService {
  // Luôn lấy kho tại thời điểm gọi (không giữ tham chiếu lâu) để cùng một kho với Danh sách đơn, kể cả khi kho được đặt lại.
  const copyCustomer = (customer: Customer): Customer => ({ ...customer })
  const copyProduct = (product: Product): Product => ({ ...product })

  return {
    async getOrderConfig() {
      await wait()
      return structuredClone(getOrderStore().config)
    },

    async searchCustomers(query) {
      await wait()
      const { customers } = getOrderStore()
      const needle = normalizeForSearch(query)
      const found = needle
        ? customers.filter((c) => [c.code, c.name, c.phone].some((field) => normalizeForSearch(field).includes(needle)))
        : customers
      return found.slice(0, 8).map(copyCustomer)
    },

    async searchProducts(query) {
      await wait()
      const { products } = getOrderStore()
      const tokens = normalizeForSearch(query).split(' ').filter(Boolean)
      const matched = tokens.length > 0
        ? products.filter((p) => {
            const haystack = normalizeForSearch(`${p.name} ${p.code} ${p.brand} ${PRODUCT_CATEGORY_LABELS[p.category]}`)
            return tokens.every((token) => haystack.includes(token))
          })
        : products
      return filterAndSortOrderProducts(matched, query).map(copyProduct)
    },

    async createDraftOrder(request, viewer) {
      await wait()
      if (!viewer.roles.some((role) => role === 'ADMIN' || role === 'MANAGER')) {
        throw new ApiError({ status: 403, code: 'FORBIDDEN', message: 'Chỉ chủ cửa hàng hoặc quản lý được tạo đơn.' })
      }
      const store = getOrderStore()
      const customer = store.customers.find((c) => c.id === request.customerId)
      if (!customer) throw new ApiError({ status: 404, code: 'CUSTOMER_NOT_FOUND', message: 'Không tìm thấy khách hàng.' })

      const drafts: DraftLine[] = request.lines.map((line, index) => {
        const product = store.products.find((p) => p.id === line.productId)
        if (!product) throw new ApiError({ status: 404, code: 'PRODUCT_NOT_FOUND', message: 'Không tìm thấy sản phẩm.' })
        return { key: String(index), product, quantity: line.quantity }
      })

      const { issues } = validateOrder({ customer, lines: drafts, config: store.config, dateKey: getVietnamDateKey() })
      const firstIssue = issues[0]
      if (firstIssue) {
        const code = firstIssue.code === 'INSUFFICIENT_STOCK' ? 'INSUFFICIENT_STOCK' : 'VALIDATION_ERROR'
        throw new ApiError({ status: code === 'VALIDATION_ERROR' ? 422 : 409, code, message: firstIssue.message })
      }

      // Đơn nháp vào kho chung: chưa trừ tồn, chưa ghi nợ, chưa thu tiền, chưa xác nhận vỏ, chưa phát hành hóa đơn chính thức.
      for (const line of request.lines) {
        const count = line.shellCount
        if (count !== undefined && (!Number.isInteger(count) || count < 0 || count > line.quantity)) {
          throw new ApiError({ status: 422, code: 'VALIDATION_ERROR', message: 'Số vỏ kèm theo phải từ 0 đến số bình.' })
        }
      }
      const shipper = requireShipper(request)
      const saved = createDraftOrder(store, {
        shipper,
        customerId: customer.id,
        lines: request.lines.map((line) => ({ ...line })),
        deliveryMode: request.deliveryMode,
        note: request.note.trim() || undefined,
        creator: findMockStaffById(viewer.id) ?? MOCK_STAFF.admin,
      })
      return structuredClone(saved)
    },
  }
}
