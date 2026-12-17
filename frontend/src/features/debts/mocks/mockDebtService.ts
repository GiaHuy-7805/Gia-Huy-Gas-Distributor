import { ApiError } from '../../../shared/api/ApiError'
import type { FieldErrors, Page } from '../../../shared/api/types'
import { todayIsoDate } from '../../../shared/utils/date'
import type { DebtService } from '../services/debtService'
import type {
  AmountCount,
  DebtScope,
  ReceivableDetail,
  ReceivableStatus,
  ReceivableSummary,
} from '../types'
import { createSeedReceivables, deriveStatus, MOCK_PAYMENT_METHODS, type StoredReceivable } from './debtMockData'

/**
 * Mock đóng vai backend: tự tính còn lại, trạng thái, tổng hợp và kiểm tra phạm vi SHIPPER/số tiền thu.
 * Lưu trong bộ nhớ của tab, mất khi tải lại trang; không đồng bộ sang module Khách hàng/Báo cáo (mock riêng).
 */
const LATENCY_MS = 250
let store: StoredReceivable[] | null = null
let nextPaymentNumber = 100

const receivables = () => (store ??= createSeedReceivables())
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

/** SHIPPER chỉ thấy khoản nợ theo từng đơn (QUAN) có đơn do mình giao, không thấy kỳ gộp của khách LE. */
function inScope(item: StoredReceivable, scope: DebtScope): boolean {
  if (scope.kind === 'ALL') return true
  return item.kind === 'ORDER' && item.shipperIds.includes(scope.shipperId)
}

function toSummary(item: StoredReceivable): ReceivableSummary {
  return {
    id: item.id, kind: item.kind, customerId: item.customerId, customerCode: item.customerCode, customerName: item.customerName,
    group: item.group, label: item.label, periodStart: item.periodStart, earliestOrderDate: item.earliestOrderDate,
    dueDate: item.dueDate, orderCount: item.orderCount, totalAmount: item.totalAmount, paidAmount: item.paidAmount,
    remaining: item.remaining, status: item.status, isDemo: item.isDemo,
  }
}

function toDetail(item: StoredReceivable): ReceivableDetail {
  return clone({ ...toSummary(item), termDays: item.termDays, orders: item.orders, payments: item.payments })
}

const stripDiacritics = (value: string) =>
  value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase()

function sum(items: StoredReceivable[], pick: (item: StoredReceivable) => number): AmountCount {
  return { amount: items.reduce((total, item) => total + pick(item), 0), count: items.length }
}

function findInScope(scope: DebtScope, id: string): StoredReceivable {
  const found = receivables().find((item) => item.id === id)
  if (!found || !inScope(found, scope)) throw new ApiError({ status: 404, code: 'RECEIVABLE_NOT_FOUND', message: 'Không tìm thấy khoản nợ.' })
  return found
}

export const mockDebtService: DebtService = {
  summary(query) {
    return delay(() => {
      const items = receivables().filter((item) => inScope(item, query.scope) && (query.group === 'ALL' || item.group === query.group))
      const open = items.filter((item) => item.remaining > 0)
      const payments = items.flatMap((item) => item.payments).filter((payment) => payment.paidAt >= query.collectedFrom && payment.paidAt <= query.collectedTo)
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
        .filter((item) => inScope(item, query.scope))
        .filter((item) => query.group === 'ALL' || item.group === query.group)
        .filter((item) => {
          if (query.status === 'ALL') return true
          if (query.status === 'ATTENTION') return item.status === 'DEN_HAN' || item.status === 'QUA_HAN'
          return item.status === query.status
        })
        .filter((item) => (query.dueFrom === null || item.dueDate >= query.dueFrom) && (query.dueTo === null || item.dueDate <= query.dueTo))
        .filter((item) => needle === '' || [item.customerName, item.customerCode, item.label].some((text) => stripDiacritics(text).includes(needle)))
        .sort((a, b) => STATUS_ORDER[a.status] - STATUS_ORDER[b.status] || a.dueDate.localeCompare(b.dueDate))
      const start = (query.page - 1) * query.pageSize
      return { items: matched.slice(start, start + query.pageSize).map(toSummary), total: matched.length, page: query.page, pageSize: query.pageSize }
    })
  },

  get(scope, receivableId) {
    return delay(() => toDetail(findInScope(scope, receivableId)))
  },

  recordPayment(scope, receivableId, input) {
    return delay(() => {
      const item = findInScope(scope, receivableId)
      const fieldErrors: FieldErrors = {}
      const today = todayIsoDate()
      const method = MOCK_PAYMENT_METHODS.find((entry) => entry.code === input.methodCode)
      if (item.remaining <= 0) throw new ApiError({ status: 422, code: 'RECEIVABLE_ALREADY_PAID', message: 'Khoản nợ này đã được thanh toán đủ.' })
      if (!Number.isInteger(input.amount) || input.amount <= 0) fieldErrors.amount = 'Số tiền thu phải lớn hơn 0.'
      else if (input.amount > item.remaining) fieldErrors.amount = 'Số tiền thu không được lớn hơn số còn nợ.'
      if (!method) fieldErrors.methodCode = 'Hình thức thanh toán không có trong danh mục.'
      if (input.paidAt > today) fieldErrors.paidAt = 'Ngày thu không được ở tương lai.'
      if (input.paidAt < item.earliestOrderDate) fieldErrors.paidAt = 'Ngày thu không được trước ngày đơn sớm nhất.'
      if (Object.keys(fieldErrors).length > 0 || !method) throw new ApiError({ status: 400, code: 'VALIDATION_ERROR', message: 'Dữ liệu thanh toán không hợp lệ.', fieldErrors })

      nextPaymentNumber += 1
      item.payments.push({
        id: `demo-tt-${nextPaymentNumber}`,
        paidAt: input.paidAt,
        amount: input.amount,
        methodCode: method.code,
        methodName: method.name,
        note: input.note,
        receivedBy: scope.kind === 'MY_DELIVERIES' ? 'Người giao (xem trước)' : 'Người dùng demo',
        recordedAt: new Date().toISOString(),
      })
      item.paidAmount += input.amount
      item.remaining -= input.amount
      item.status = deriveStatus(item.remaining, item.dueDate)
      return toDetail(item)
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
