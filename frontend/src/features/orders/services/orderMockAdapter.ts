import { ApiError } from '../../../shared/api/ApiError'
import { getVietnamDateKey } from '../../../shared/utils/format'
import { normalizeForSearch } from '../../../shared/utils/text'
import { calculatePreview, validateOrder } from '../lib/calculator'
import { PRODUCT_CATEGORY_LABELS } from '../lib/labels'
import { createDraftOrder } from '../mocks/draftOrder'
import { getOrderStore } from '../mocks/orderStore'
import type { Customer, DraftLine, OrderInvoiceLine, Product, SubmittedOrder } from '../types'
import type { OrderService } from './orderService'

const LATENCY_MS = 220
const wait = () => new Promise<void>((resolve) => window.setTimeout(resolve, LATENCY_MS))

/**
 * Adapter MOCK: mô phỏng backend bằng bộ nhớ trong trình duyệt (mất khi tải lại trang).
 * Đọc khách, sản phẩm, người giao từ KHO CHUNG `orderStore` (cùng kho với Danh sách đơn) và ghi đơn vừa tạo
 * vào đó dưới dạng ĐƠN NHÁP. Nó kiểm tra lại tồn, hạn mức, người giao như backend thật phải làm.
 * Mã lỗi dưới đây là giả định.
 *
 * Đang chuyển tiếp: kết quả trả về vẫn theo luồng V1–V4 cũ cho tới bước "Tạo đơn" (đơn nháp + hóa đơn tạm tính).
 * Đơn lưu trong kho đã theo quy trình mới, và tồn kho/nợ chỉ đổi khi đơn hoàn thành, không đổi lúc tạo.
 */
export function createMockOrderService(): OrderService {
  // Luôn lấy kho tại thời điểm gọi (không giữ tham chiếu lâu) để cùng một kho với Danh sách đơn, kể cả khi kho được đặt lại.
  const copyCustomer = (customer: Customer): Customer => ({ ...customer })
  const copyProduct = (product: Product): Product => ({ ...product })

  return {
    async getOrderConfig() {
      await wait()
      const { config } = getOrderStore()
      return structuredClone(config)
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
      const needle = normalizeForSearch(query)
      const found = needle
        ? products.filter((p) =>
            [p.name, p.code, p.brand, PRODUCT_CATEGORY_LABELS[p.category]].some((field) => normalizeForSearch(field).includes(needle)),
          )
        : products
      return found.map(copyProduct)
    },

    async listActiveShippers() {
      await wait()
      const { shippers } = getOrderStore()
      return shippers.filter((s) => s.status === 'DANG_LAM').map(({ id, fullName }) => ({ id, fullName }))
    },

    async submitOrder(request) {
      await wait()
      const store = getOrderStore()
      const { config, products, customers, shippers } = store
      const customer = customers.find((c) => c.id === request.customerId)
      if (!customer) throw new ApiError({ status: 404, code: 'CUSTOMER_NOT_FOUND', message: 'Không tìm thấy khách hàng.' })

      const shipper = request.deliveryMode === 'DELIVERY' ? shippers.find((s) => s.id === request.shipperId) : undefined
      if (request.deliveryMode === 'DELIVERY' && (!shipper || shipper.status !== 'DANG_LAM')) {
        throw new ApiError({ status: 422, code: 'VALIDATION_ERROR', message: 'Đơn giao tận nơi cần chọn người giao đang làm việc.' })
      }

      const drafts: DraftLine[] = request.lines.map((line, index) => {
        const product = products.find((p) => p.id === line.productId)
        if (!product) throw new ApiError({ status: 404, code: 'PRODUCT_NOT_FOUND', message: 'Không tìm thấy sản phẩm.' })
        return {
          key: String(index),
          product,
          quantity: line.quantity,
          situation: line.containerSituation,
          customerContainer: line.customerContainer ?? 'USABLE',
          note: line.note,
        }
      })

      const method = request.payment ? config.paymentMethods.find((m) => m.code === request.payment?.methodCode) : undefined
      if (request.payment && !method) {
        throw new ApiError({ status: 422, code: 'VALIDATION_ERROR', message: 'Hình thức thanh toán không hợp lệ.' })
      }

      const dateKey = getVietnamDateKey()
      const result = validateOrder({
        customer,
        lines: drafts,
        config,
        payment: { mode: 'CUSTOM', amount: request.payment?.amount ?? 0 },
        dateKey,
        deliveryMode: request.deliveryMode,
        shipperId: request.shipperId,
        paymentMethodCode: request.payment?.methodCode ?? null,
        // Mock tin vào vai trò người duyệt trong request; backend thật phải tự xác thực từ token.
        creditApproval: request.creditApproval
          ? { approvedDebtAfter: Number.MAX_SAFE_INTEGER, approverRole: request.creditApproval.approverRole, note: request.creditApproval.note }
          : null,
      })
      const firstIssue = result.issues[0]
      if (firstIssue) {
        const code =
          firstIssue.code === 'INSUFFICIENT_STOCK' ? 'INSUFFICIENT_STOCK'
          : firstIssue.code === 'CREDIT_EXCEEDED' ? 'CREDIT_LIMIT_EXCEEDED'
          : 'VALIDATION_ERROR'
        throw new ApiError({ status: code === 'VALIDATION_ERROR' ? 422 : 409, code, message: firstIssue.message })
      }

      const preview = calculatePreview({ customer, lines: drafts, config, payment: { mode: 'CUSTOM', amount: request.payment?.amount ?? 0 }, dateKey })
      // Đơn nháp vào kho chung: chưa trừ tồn, chưa ghi nợ, chưa xác nhận vỏ/tiền.
      const saved = createDraftOrder(store, {
        customerId: customer.id,
        lines: request.lines.map((line) => ({ productId: line.productId, quantity: line.quantity })),
        shipperId: request.deliveryMode === 'DELIVERY' ? request.shipperId : null,
        note: request.lines.map((line) => line.note).filter(Boolean).join('; ') || undefined,
      })

      const invoiceLines: OrderInvoiceLine[] = drafts.map((draft, index) => {
        const linePreview = preview.lines[index]
        return {
          productName: draft.product.name,
          productCode: draft.product.code,
          quantity: draft.quantity,
          unitPrice: linePreview?.price.unitPrice ?? draft.product.defaultPrice,
          priceSource: linePreview?.price.source ?? 'DEFAULT',
          situation: draft.product.hasContainer ? draft.situation : null,
          goodsTotal: linePreview?.goodsTotal ?? 0,
          deposit: linePreview?.effect.deposit ?? 0,
        }
      })

      return {
        orderCode: saved.code,
        invoiceNumber: `TT-${saved.code}`,
        status: 'HOAN_THANH',
        completedAt: new Date().toISOString(),
        customer: { code: customer.code, name: customer.name, phone: customer.phone, group: customer.group },
        sellerName: 'Nhân viên bán hàng (demo)',
        shipperName: shipper?.fullName ?? null,
        deliveryMode: request.deliveryMode,
        lines: invoiceLines,
        goodsTotal: preview.goodsTotal,
        depositTotal: preview.depositTotal,
        grandTotal: preview.grandTotal,
        paid: preview.paid,
        debt: preview.debt,
        paymentMethodLabel: method?.label ?? null,
        emptiesReceived: preview.emptiesReceived,
        containerDebtDelta: preview.containerDebtDelta,
        isDemo: true,
      } satisfies SubmittedOrder
    },
  }
}
