import { SEED_SAMPLE_DATA } from '../../../shared/config/seedData'
import { addDaysIso } from '../../../shared/utils/date'
import { toVietnamDateKey } from '../../../shared/utils/format'
import { MAX_COLLECTION_PERIOD_DAYS } from '../../customers/rules'
import { endOfMonthKey } from '../../orders/lib/debtTerms'
import { isDebtPayment } from '../../orders/services/debtPayments'
import type { Customer, OrderDetail } from '../../orders/types'
import { deriveStatus } from '../mocks/debtMockData'
import type { ReceivableDetail, ReceivableOrder, ReceivablePayment } from '../types'

/**
 * READ-MODEL công nợ: dẫn xuất hoàn toàn từ đơn hàng (canonical order state), không lưu bản sao nào.
 *
 * Một đơn thuộc công nợ khi: quản lý đã xác nhận tiền, đơn chưa hủy, và (còn nợ hoặc đã từng được thu nợ).
 * Đơn nháp chưa xác nhận tiền không có nợ. Đơn thu đủ ngay lúc xác nhận không bao giờ là công nợ.
 *
 * MỐC THỜI GIAN (chủ dự án đã chốt): hạn nợ và kỳ thu nợ tính từ NGÀY TẠO ĐƠN (`createdAt`), vì quản lý xác nhận khách được nợ ngay lúc
 * tạo đơn. Ngày quản lý xác nhận tiền KHÔNG phải mốc; nó chỉ quyết định nợ đã phát sinh hay chưa (điều kiện ở trên).
 *  - QUAN: mỗi đơn một khoản nợ (BR-12), hạn = ngày tạo đơn + `paymentTermDays` của khách.
 *  - LE: gom theo kỳ thu nợ (BR-11): kỳ bắt đầu ở ngày tạo của đơn nợ sớm nhất chưa thuộc kỳ nào và kéo dài `debtPeriodDays`
 *    của khách (mặc định 30 ngày); hạn của kỳ = đầu kỳ + `debtPeriodDays`. Đơn có ngày tạo trong kỳ thì vào kỳ đó, ngoài kỳ thì mở kỳ mới.
 */

export interface ReceivableSource {
  orders: readonly OrderDetail[]
  customers: readonly Customer[]
}

/** Kết quả cùng một thao tác tính toán, giữ thêm vài thông tin nội bộ để phân bổ khoản thu theo kỳ. */
export interface DerivedReceivable extends ReceivableDetail {
  /** Mã đơn theo thứ tự phân bổ khoản thu (đơn tạo sớm nhất trước). */
  allocationOrderIds: readonly string[]
}

const dayKey = (iso: string): string => toVietnamDateKey(iso) ?? iso.slice(0, 10)

/** Hạn nợ quản lý chọn khi xác nhận đơn (`yyyy-MM-dd`), ưu tiên hơn quy tắc cũ. */
export function chosenDueDate(order: OrderDetail): string | null {
  return order.debtDueDateChosen && order.debtDueDate ? dayKey(order.debtDueDate) : null
}

export function isReceivableOrder(order: OrderDetail): boolean {
  if (order.status === 'HUY' || !order.paymentConfirmedAt) return false
  return order.debtAmount > 0 || order.payments.some(isDebtPayment)
}

function toReceivableOrder(order: OrderDetail): ReceivableOrder {
  return {
    orderId: order.id,
    orderCode: order.code,
    orderDate: dayKey(order.createdAt),
    amount: order.totalAmount,
    remaining: order.debtAmount,
    deliveryType: order.fulfillment === 'GIAO_TAN_NOI' ? 'GIAO_TAN_NOI' : 'TAI_CUA_HANG',
    shipperName: order.shipper?.fullName ?? null,
  }
}

function toReceivablePayments(order: OrderDetail): ReceivablePayment[] {
  return order.payments.map((payment) => ({
    id: payment.id,
    orderCode: order.code,
    isDebtCollection: isDebtPayment(payment),
    paidAt: dayKey(payment.paidAt),
    amount: payment.amount,
    methodCode: payment.method === 'Tiền mặt' ? 'TIEN_MAT' : payment.method,
    methodName: payment.method,
    note: payment.note ?? '',
    receivedBy: payment.receivedBy.fullName,
    recordedAt: payment.paidAt,
  }))
}

const ddmm = (key: string) => `${key.slice(8, 10)}/${key.slice(5, 7)}`

function assemble(
  base: Pick<ReceivableDetail, 'id' | 'kind' | 'label' | 'periodStart' | 'dueDate' | 'termDays'>,
  customer: Pick<Customer, 'id' | 'code' | 'name' | 'group'>,
  orders: readonly OrderDetail[],
  today: string,
): DerivedReceivable {
  const totalAmount = orders.reduce((sum, order) => sum + order.totalAmount, 0)
  const remaining = orders.reduce((sum, order) => sum + order.debtAmount, 0)
  return {
    ...base,
    customerId: customer.id,
    customerCode: customer.code,
    customerName: customer.name,
    group: customer.group,
    earliestOrderDate: orders.map((order) => dayKey(order.createdAt)).sort()[0] ?? base.dueDate,
    orderCount: orders.length,
    totalAmount,
    paidAmount: totalAmount - remaining,
    remaining,
    status: deriveStatus(remaining, base.dueDate, today),
    isDemo: SEED_SAMPLE_DATA,
    orders: orders.map(toReceivableOrder),
    payments: orders.flatMap(toReceivablePayments),
    allocationOrderIds: orders.map((order) => order.id),
  }
}

/** Thứ tự gom kỳ và phân bổ khoản thu: đơn tạo sớm trước, bằng nhau thì theo mã đơn. */
const byCreation = (a: OrderDetail, b: OrderDetail) => a.createdAt.localeCompare(b.createdAt) || a.code.localeCompare(b.code)

export function buildReceivables(source: ReceivableSource, today: string): DerivedReceivable[] {
  const customerById = new Map(source.customers.map((customer) => [customer.id, customer]))
  const byCustomer = new Map<string, OrderDetail[]>()
  for (const order of source.orders) {
    if (!isReceivableOrder(order)) continue
    byCustomer.set(order.customer.id, [...(byCustomer.get(order.customer.id) ?? []), order])
  }

  const result: DerivedReceivable[] = []
  for (const [customerId, customerOrders] of byCustomer) {
    const first = customerOrders[0]
    if (!first) continue
    const customerRecord = customerById.get(customerId)
    const customer = customerRecord ?? { id: customerId, code: '', name: first.customer.name, group: first.customer.group }
    const sorted = [...customerOrders].sort(byCreation)

    // Chế độ kỳ tháng dương lịch (Task 06-D): áp dụng cho LE hoặc QUAN được ADMIN bật `debtMode = 'THEO_KY'`.
    if (customerRecord?.debtMode === 'THEO_KY' && customer.group !== 'VANG_LAI') {
      const byMonth = new Map<string, OrderDetail[]>()
      for (const order of sorted) {
        const month = dayKey(order.createdAt).slice(0, 7)
        byMonth.set(month, [...(byMonth.get(month) ?? []), order])
      }
      for (const [month, monthOrders] of [...byMonth.entries()].sort(([a], [b]) => a.localeCompare(b))) {
        const periodStart = `${month}-01`
        const dueDate = endOfMonthKey(periodStart)
        result.push(assemble(
          { id: `no-m:${customerId}:${month}`, kind: 'PERIOD', label: `Tháng ${month.slice(5, 7)}/${month.slice(0, 4)}`, periodStart, dueDate, termDays: 0 },
          customer, monthOrders, today,
        ))
      }
      continue
    }

    if (customer.group === 'QUAN' || customerRecord?.debtMode === 'TUNG_DON') {
      const termDays = customerRecord?.paymentTermDays ?? 30
      for (const order of sorted) {
        const dueDate = chosenDueDate(order) ?? addDaysIso(dayKey(order.createdAt), termDays)
        result.push(assemble(
          { id: `no-o:${order.id}`, kind: 'ORDER', label: `Đơn ${order.code}`, periodStart: null, dueDate, termDays },
          customer, [order], today,
        ))
      }
      continue
    }

    // LE: gom theo kỳ. Khách chưa cấu hình kỳ thu nợ dùng mặc định 30 ngày (mức tối đa của BR-11).
    const termDays = customerById.get(customerId)?.debtPeriodDays ?? MAX_COLLECTION_PERIOD_DAYS
    let periodStart = ''
    let bucket: OrderDetail[] = []
    const flush = () => {
      if (bucket.length === 0) return
      const dueDate = addDaysIso(periodStart, termDays)
      result.push(assemble(
        { id: `no-p:${customerId}:${periodStart}`, kind: 'PERIOD', label: `Kỳ ${ddmm(periodStart)} – ${ddmm(dueDate)}`, periodStart, dueDate, termDays },
        customer, bucket, today,
      ))
      bucket = []
    }
    for (const order of sorted.filter((item) => chosenDueDate(item) === null)) {
      const created = dayKey(order.createdAt)
      if (bucket.length > 0 && created >= addDaysIso(periodStart, termDays)) flush()
      if (bucket.length === 0) periodStart = created
      bucket.push(order)
    }
    flush()
    // Đơn đã có hạn do quản lý chọn là khoản nợ riêng theo đơn.
    for (const order of sorted) {
      const dueDate = chosenDueDate(order)
      if (dueDate === null) continue
      result.push(assemble(
        { id: `no-o:${order.id}`, kind: 'ORDER', label: `Đơn ${order.code}`, periodStart: null, dueDate, termDays },
        customer, [order], today,
      ))
    }
  }
  return result
}
