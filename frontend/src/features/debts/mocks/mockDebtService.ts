import { ApiError } from '../../../shared/api/ApiError'
import type { FieldErrors, Page } from '../../../shared/api/types'
import { MOCK_STAFF, findMockStaffById } from '../../../shared/mocks/mockDirectory'
import { todayIsoDate } from '../../../shared/utils/date'
import { getOrderStore } from '../../orders/mocks/orderStore'
import { debtPaymentId, recordDebtPayment } from '../../orders/services/debtPayments'
import type { DebtService } from '../services/debtService'
import { buildReceivables, type DerivedReceivable } from '../services/receivableReadModel'
import type { AmountCount, ReceivableDetail, ReceivableStatus, ReceivableSummary } from '../types'
import { MOCK_PAYMENT_METHODS } from './debtMockData'

/**
 * Mock đóng vai backend. KHÔNG có kho công nợ riêng: mỗi lần gọi, danh sách khoản nợ được dẫn xuất lại từ đơn hàng trong kho
 * chuẩn `getOrderStore()`, nên Công nợ, Khách hàng, Đơn hàng luôn cùng một số. Thu nợ ghi vào đơn qua `recordDebtPayment`.
 * Dữ liệu nằm trong bộ nhớ của tab: tải lại trang là về dữ liệu mẫu ban đầu.
 */
const LATENCY_MS = 250

const delay = <T>(compute: () => T): Promise<T> =>
  new Promise((resolve, reject) => {
    setTimeout(() => {
      try {
        resolve(compute())
      } catch (error) {
        reject(error)
      }
    }, LATENCY_MS)
  })
const clone = <T>(value: T): T => structuredClone(value)

const STATUS_ORDER: Record<ReceivableStatus, number> = { QUA_HAN: 0, DEN_HAN: 1, CHUA_DEN_HAN: 2, DA_THANH_TOAN: 3 }

function receivables(): DerivedReceivable[] {
  const { orders, customers } = getOrderStore()
  return buildReceivables({ orders, customers }, todayIsoDate())
}

function toSummary(item: ReceivableDetail): ReceivableSummary {
  return {
    id: item.id, kind: item.kind, customerId: item.customerId, customerCode: item.customerCode, customerName: item.customerName,
    group: item.group, label: item.label, periodStart: item.periodStart, earliestOrderDate: item.earliestOrderDate,
    dueDate: item.dueDate, orderCount: item.orderCount, totalAmount: item.totalAmount, paidAmount: item.paidAmount,
    remaining: item.remaining, status: item.status, isDemo: item.isDemo,
  }
}

function toDetail(item: DerivedReceivable): ReceivableDetail {
  const { allocationOrderIds, ...detail } = item
  void allocationOrderIds // chỉ dùng nội bộ để phân bổ khoản thu; không lộ ra kiểu API
  return clone(detail)
}

const stripDiacritics = (value: string) =>
  value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase()

function sum(items: readonly ReceivableDetail[], pick: (item: ReceivableDetail) => number): AmountCount {
  return { amount: items.reduce((total, item) => total + pick(item), 0), count: items.length }
}

function find(id: string): DerivedReceivable {
  const found = receivables().find((item) => item.id === id)
  if (!found) throw new ApiError({ status: 404, code: 'RECEIVABLE_NOT_FOUND', message: 'Không tìm thấy khoản nợ.' })
  return found
}

/** Ngày thu `yyyy-MM-dd` → thời điểm ISO. Hôm nay lấy giờ hiện tại; ngày khác lấy giữa trưa giờ Việt Nam. */
function toPaidAtIso(date: string): string {
  return date === todayIsoDate() ? new Date().toISOString() : new Date(`${date}T12:00:00+07:00`).toISOString()
}

export const mockDebtService: DebtService = {
  summary(query) {
    return delay(() => {
      const items = receivables().filter((item) => query.group === 'ALL' || item.group === query.group)
      const open = items.filter((item) => item.remaining > 0)
      // "Đã thu trong kỳ" chỉ tính các lần THU NỢ; tiền người giao mang về lúc xác nhận đơn là doanh thu bán hàng, không phải thu nợ.
      const payments = items.flatMap((item) => item.payments).filter((payment) => payment.isDebtCollection && payment.paidAt >= query.collectedFrom && payment.paidAt <= query.collectedTo)
      return {
        totalOutstanding: sum(open, (item) => item.remaining),
        dueToday: sum(open.filter((item) => item.status === 'DEN_HAN'), (item) => item.remaining),
        overdue: sum(open.filter((item) => item.status === 'QUA_HAN'), (item) => item.remaining),
        collected: { amount: payments.reduce((total, payment) => total + payment.amount, 0), count: payments.length, from: query.collectedFrom, to: query.collectedTo },
      }
    })
  },

  list(query) {
    return delay<Page<ReceivableSummary>>(() => {
      const needle = stripDiacritics(query.q.trim())
      const matched = receivables()
        .filter((item) => query.group === 'ALL' || item.group === query.group)
        .filter((item) => {
          if (query.status === 'ALL') return true
          if (query.status === 'ATTENTION') return item.status === 'DEN_HAN' || item.status === 'QUA_HAN'
          return item.status === query.status
        })
        .filter((item) => (query.dueFrom === null || item.dueDate >= query.dueFrom) && (query.dueTo === null || item.dueDate <= query.dueTo))
        .filter((item) => needle === '' || [item.customerName, item.customerCode, item.label, ...item.orders.map((order) => order.orderCode)].some((text) => stripDiacritics(text).includes(needle)))
        .sort((a, b) => STATUS_ORDER[a.status] - STATUS_ORDER[b.status] || a.dueDate.localeCompare(b.dueDate) || a.customerName.localeCompare(b.customerName, 'vi'))
      const start = (query.page - 1) * query.pageSize
      return { items: matched.slice(start, start + query.pageSize).map(toSummary), total: matched.length, page: query.page, pageSize: query.pageSize }
    })
  },

  get(receivableId) {
    return delay(() => toDetail(find(receivableId)))
  },

  /**
   * Thu nợ. Khoản của khách QUAN gắn một đơn; khoản theo kỳ của khách LE được PHÂN BỔ vào các đơn của kỳ theo thứ tự nợ phát sinh
   * sớm nhất trước (đề xuất, chưa được chủ cửa hàng chốt). Mỗi đơn nhận một lần thu qua `recordDebtPayment` với cùng khóa chống trùng,
   * nên thử lại / bấm đúp không ghi trùng. `actorId` chỉ phục vụ mock; backend thật lấy người thu từ token.
   */
  recordPayment(receivableId, input, actorId) {
    return delay(() => {
      const item = find(receivableId)
      const store = getOrderStore()
      const members = item.allocationOrderIds.flatMap((id) => store.orders.find((order) => order.id === id) ?? [])

      // Thử lại với cùng khóa: trả lại kết quả đã ghi, không ghi thêm.
      if (input.idempotencyKey.trim() !== '') {
        const replayed = members.flatMap((order) => order.payments.filter((payment) => payment.id === debtPaymentId(order.id, input.idempotencyKey)))
        if (replayed.length > 0) {
          const replayedTotal = replayed.reduce((total, payment) => total + payment.amount, 0)
          if (replayedTotal !== input.amount) {
            throw new ApiError({ status: 409, code: 'IDEMPOTENCY_KEY_REUSED', message: 'Khóa thu nợ này đã được dùng cho một lần thu khác số tiền.' })
          }
          return toDetail(find(receivableId))
        }
      }

      const fieldErrors: FieldErrors = {}
      const today = todayIsoDate()
      const method = MOCK_PAYMENT_METHODS.find((entry) => entry.code === input.methodCode)
      if (item.remaining <= 0) throw new ApiError({ status: 422, code: 'RECEIVABLE_ALREADY_PAID', message: 'Khoản nợ này đã được thanh toán đủ.' })
      if (input.idempotencyKey.trim() === '') throw new ApiError({ status: 400, code: 'VALIDATION_ERROR', message: 'Thiếu khóa chống trùng cho lần thu nợ.' })
      if (!Number.isInteger(input.amount) || input.amount <= 0) fieldErrors.amount = 'Số tiền thu phải lớn hơn 0.'
      else if (input.amount > item.remaining) fieldErrors.amount = 'Số tiền thu không được lớn hơn số còn nợ.'
      if (!method) fieldErrors.methodCode = 'Chỉ nhận tiền mặt.'
      if (input.paidAt > today) fieldErrors.paidAt = 'Ngày thu không được ở tương lai.'
      else if (input.paidAt < item.earliestOrderDate) fieldErrors.paidAt = 'Ngày thu không được trước ngày đơn sớm nhất.'
      if (Object.keys(fieldErrors).length > 0 || !method) throw new ApiError({ status: 400, code: 'VALIDATION_ERROR', message: 'Dữ liệu thanh toán không hợp lệ.', fieldErrors })

      const receivedBy = (actorId ? findMockStaffById(actorId) : null) ?? MOCK_STAFF.admin
      const paidAt = toPaidAtIso(input.paidAt)
      let toAllocate = input.amount
      for (const order of members) {
        if (toAllocate <= 0) break
        const amount = Math.min(toAllocate, order.debtAmount)
        if (amount <= 0) continue
        recordDebtPayment({ orderId: order.id, amount, paidAt, idempotencyKey: input.idempotencyKey, receivedBy, ...(input.note ? { note: input.note } : {}) })
        toAllocate -= amount
      }
      return toDetail(find(receivableId))
    })
  },

  listPaymentMethods() {
    return delay(() => clone([...MOCK_PAYMENT_METHODS]))
  },

  reminders() {
    return delay(() => {
      const open = receivables().filter((item) => item.remaining > 0)
      const dueToday = open.filter((item) => item.status === 'DEN_HAN')
      const overdue = open.filter((item) => item.status === 'QUA_HAN').sort((a, b) => a.dueDate.localeCompare(b.dueDate))
      return {
        dueToday: dueToday.slice(0, 20).map(toSummary),
        overdue: overdue.slice(0, 20).map(toSummary),
        dueTodayTotal: sum(dueToday, (item) => item.remaining),
        overdueTotal: sum(overdue, (item) => item.remaining),
        generatedAt: new Date().toISOString(),
      }
    })
  },
}

