import { toVietnamDateKey } from '../../../shared/utils/format'
import type { CustomerGroup, OrderDetail } from '../../orders/types'

/**
 * READ-MODEL DÙNG CHUNG cho Dashboard và Báo cáo: các hàm THUẦN dẫn xuất số liệu từ danh sách đơn của kho đơn chuẩn
 * (`getOrderStore().orders`). Không có kho, bản sao hay bộ nhớ đệm nào ở đây, nên Dashboard và Báo cáo luôn ra cùng một số
 * cho cùng một thời điểm, và đổi đơn (hoàn thành, hủy, thu nợ) là hai nơi cùng đổi.
 *
 * Ngày là khóa `yyyy-MM-dd` theo giờ Việt Nam. Mọi số tiền là VND nguyên, lấy nguyên từ trường của đơn (`goodsAmount`,
 * `debtAmount`...), không tính lại ở đây.
 */

const DAY_MS = 24 * 60 * 60 * 1000

export const dateKeyOf = (value: string | number | Date): string => toVietnamDateKey(value) ?? ''

/* ------------------------------------------------------------------ Doanh thu */

/**
 * Doanh thu của MỘT đơn = tiền hàng (`goodsAmount`) của đơn HOÀN THÀNH, ghi nhận lúc hoàn thành (BR-17). Đơn nháp và đơn hủy là 0.
 * Công nợ KHÔNG phải doanh thu và cũng không bị trừ khỏi doanh thu: đơn còn nợ vẫn tính đủ tiền hàng, tiền thu nợ về sau
 * không cộng thêm.
 *
 * OPEN QUESTION (chưa được chủ dự án chốt, giữ nguyên công thức hiện có): (1) tiền bán vỏ (`shellChargeAmount` và các khoản
 * điều chỉnh vỏ) có tính vào doanh thu không, hiện KHÔNG; (2) khoản cửa hàng trả khách khi thu mua vỏ (`storePayoutAmount`)
 * được tính thế nào trong báo cáo thu chi/doanh thu, hiện KHÔNG đưa vào đâu.
 */
export function revenueOf(order: OrderDetail): number {
  return order.status === 'HOAN_THANH' ? order.goodsAmount : 0
}

/**
 * Thời điểm hoàn thành đơn (mốc ghi nhận doanh thu): sự kiện HOAN_THANH gần nhất, nếu thiếu thì giờ phát hành hóa đơn
 * chính thức, cuối cùng là giờ tạo đơn. `null` với đơn chưa hoàn thành hoặc đã hủy.
 */
export function completedAtOf(order: OrderDetail): string | null {
  if (order.status !== 'HOAN_THANH') return null
  const event = [...order.events].reverse().find((item) => item.type === 'HOAN_THANH')
  return event?.at ?? order.invoice?.issuedAt ?? order.createdAt
}

export interface CompletedOrder {
  order: OrderDetail
  /** ISO 8601. */
  completedAt: string
  /** Ngày hoàn thành theo giờ Việt Nam. */
  day: string
  revenue: number
}

export function completedOrdersOf(orders: readonly OrderDetail[]): CompletedOrder[] {
  const result: CompletedOrder[] = []
  for (const order of orders) {
    const completedAt = completedAtOf(order)
    if (completedAt) result.push({ order, completedAt, day: dateKeyOf(completedAt), revenue: revenueOf(order) })
  }
  return result
}

/** Ngày hủy (giờ Việt Nam) của đơn đã hủy; `null` nếu đơn không hủy. Đơn hủy không bao giờ được tính là hoàn thành. */
export function cancelledDayOf(order: OrderDetail): string | null {
  return order.status === 'HUY' ? dateKeyOf(order.cancellation?.cancelledAt ?? order.createdAt) : null
}

/* ------------------------------------------------------------------ Công nợ */

export interface DebtRecord {
  orderId: string
  orderCode: string
  customerId: string
  customerName: string
  customerPhone: string
  group: CustomerGroup
  /** Số còn nợ của đơn (VND), lấy nguyên `debtAmount`. Luôn lớn hơn 0. */
  amount: number
  /** Hạn thanh toán `yyyy-MM-dd`; `null` khi không xác định được hạn. */
  dueDate: string | null
}

/**
 * Hạn thanh toán của khoản nợ trên đơn.
 * - QUAN: `debtDueDate` do đơn tính (ngày xác nhận tiền + số ngày hạn thanh toán).
 * - LE: gộp theo kỳ thu nợ nhưng đơn không lưu ngày đến hạn, chỉ lưu `debtPeriodDays`.
 *   OPEN QUESTION: ranh giới kỳ của khách lẻ chưa được chốt. Tạm lấy hạn = ngày xác nhận tiền + `debtPeriodDays`
 *   (cùng cách đơn tính hạn cho khách quán); chỉ dùng để chia "quá hạn / đến hạn / chưa đến hạn", KHÔNG ảnh hưởng số tiền nợ.
 *   Cần đối chiếu với cách Công nợ (Task 04A) gom kỳ cho khách lẻ.
 */
export function dueDateOf(order: OrderDetail): string | null {
  if (order.debtDueDate) return dateKeyOf(order.debtDueDate)
  if (order.customer.group === 'LE' && order.debtPeriodDays !== null && order.paymentConfirmedAt) {
    const confirmed = Date.parse(order.paymentConfirmedAt)
    if (Number.isFinite(confirmed)) return dateKeyOf(confirmed + order.debtPeriodDays * DAY_MS)
  }
  return null
}

/**
 * Mọi khoản nợ tiền còn mở. Nợ chỉ có sau khi quản lý xác nhận tiền mà khách còn thiếu (đơn nháp chưa xác nhận tiền không có nợ)
 * và biến mất khi đơn hủy; `debtAmount` của đơn đã tính sẵn điều đó. Tổng nợ = tổng `debtAmount` của các đơn này.
 */
export function debtRecordsOf(orders: readonly OrderDetail[]): DebtRecord[] {
  return orders
    .filter((order) => order.status !== 'HUY' && order.debtAmount > 0)
    .map((order) => ({
      orderId: order.id,
      orderCode: order.code,
      customerId: order.customer.id,
      customerName: order.customer.name,
      customerPhone: order.customer.phone,
      group: order.customer.group,
      amount: order.debtAmount,
      dueDate: dueDateOf(order),
    }))
}

export const totalDebtOf = (records: readonly DebtRecord[]): number => records.reduce((sum, record) => sum + record.amount, 0)

/* ------------------------------------------------------------------ Vỏ đang mượn */

export interface BorrowedShellRecord {
  customerId: string
  customerName: string
  /** Số vỏ còn thiếu = đã mượn trừ đã trả, cộng qua mọi đơn chưa hủy của khách. */
  shellCount: number
  /** Ngày bắt đầu mượn sớm nhất còn thiếu (`yyyy-MM-dd`). */
  since: string
}

/** Vỏ khách đang mượn, gộp theo khách. Đơn hủy không tính; đơn đã trả đủ vỏ (còn thiếu 0) không xuất hiện. */
export function borrowedShellsOf(orders: readonly OrderDetail[]): BorrowedShellRecord[] {
  const byCustomer = new Map<string, BorrowedShellRecord>()
  for (const order of orders) {
    if (order.status === 'HUY' || !order.shell) continue
    const outstanding = order.shell.borrowedQuantity - (order.shell.returnedQuantity ?? 0)
    if (outstanding <= 0) continue
    const since = dateKeyOf(order.shell.confirmedAt ?? order.createdAt)
    const existing = byCustomer.get(order.customer.id)
    byCustomer.set(order.customer.id, {
      customerId: order.customer.id,
      customerName: order.customer.name,
      shellCount: (existing?.shellCount ?? 0) + outstanding,
      since: existing && existing.since < since ? existing.since : since,
    })
  }
  return [...byCustomer.values()]
}
