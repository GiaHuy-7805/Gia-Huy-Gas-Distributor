import { addDaysIso, todayIsoDate } from '../../../shared/utils/date'
import { createSeedCustomers } from '../../customers/mocks/customerMockData'
import type { PaymentMethod, ReceivableDetail, ReceivableOrder, ReceivablePayment, ReceivableStatus } from '../types'

/**
 * DỮ LIỆU DEMO. Số tiền, ngày và người giao đều bịa để thử giao diện (ngày tính tương đối so với hôm nay).
 * Khách demo 01, 03, 04, 06 trùng với module Khách hàng; khách demo 08–15 chỉ tồn tại trong module này.
 */
export const PREVIEW_SHIPPER_ID = 'preview-shipper' // trùng id người dùng xem trước vai trò SHIPPER
const OTHER_SHIPPER_ID = 'demo-shipper-2'

export const MOCK_PAYMENT_METHODS: readonly PaymentMethod[] = [
  { code: 'TIEN_MAT', name: 'Tiền mặt' },
  { code: 'CHUYEN_KHOAN', name: 'Chuyển khoản' },
]

const today = todayIsoDate()
const day = (offset: number) => addDaysIso(today, offset)

export function deriveStatus(remaining: number, dueDate: string, now: string = todayIsoDate()): ReceivableStatus {
  if (remaining <= 0) return 'DA_THANH_TOAN'
  if (dueDate < now) return 'QUA_HAN'
  if (dueDate === now) return 'DEN_HAN'
  return 'CHUA_DEN_HAN'
}

/** Khoản nợ lưu trong mock, kèm id người giao của từng đơn để lọc phạm vi SHIPPER (không lộ ra kiểu API). */
export interface StoredReceivable extends ReceivableDetail {
  shipperIds: (string | null)[]
}

const customers = createSeedCustomers()
function customer(id: string) {
  const found = customers.find((item) => item.id === id)
  if (!found) throw new Error(`Mock: thiếu khách ${id}`)
  return found
}

function pay(id: string, offset: number, amount: number, methodCode: string, receivedBy: string, note = ''): ReceivablePayment {
  const method = MOCK_PAYMENT_METHODS.find((item) => item.code === methodCode)
  return { id, paidAt: day(offset), amount, methodCode, methodName: method?.name ?? methodCode, note, receivedBy, recordedAt: `${day(offset)}T16:00:00+07:00` }
}

interface OrderSeed {
  code: string
  offset: number
  amount: number
  delivery?: 'TAI_CUA_HANG' | 'GIAO_TAN_NOI'
  shipperId?: string | null
}

export function makeReceivable(options: {
  id: string
  kind: 'PERIOD' | 'ORDER'
  customerId: string
  label: string
  periodStart?: number
  dueOffset: number
  termDays: number
  orders: OrderSeed[]
  payments?: ReceivablePayment[]
}): StoredReceivable {
  const owner = customer(options.customerId)
  const orders: ReceivableOrder[] = options.orders.map((order, index) => ({
    orderId: `demo-dh-${options.id}-${index}`,
    orderCode: order.code,
    orderDate: day(order.offset),
    amount: order.amount,
    deliveryType: order.delivery ?? 'TAI_CUA_HANG',
    shipperName: order.shipperId ? (order.shipperId === PREVIEW_SHIPPER_ID ? 'Người giao (demo 1)' : 'Người giao (demo 2)') : null,
  }))
  const payments = options.payments ?? []
  const totalAmount = orders.reduce((sum, order) => sum + order.amount, 0)
  const paidAmount = payments.reduce((sum, payment) => sum + payment.amount, 0)
  const remaining = totalAmount - paidAmount
  const dueDate = day(options.dueOffset)
  return {
    id: options.id,
    kind: options.kind,
    customerId: owner.id,
    customerCode: owner.code,
    customerName: owner.name,
    group: owner.group,
    label: options.label,
    periodStart: options.periodStart === undefined ? null : day(options.periodStart),
    earliestOrderDate: orders.map((order) => order.orderDate).sort()[0] ?? dueDate,
    dueDate,
    orderCount: orders.length,
    totalAmount,
    paidAmount,
    remaining,
    status: deriveStatus(remaining, dueDate),
    isDemo: true,
    termDays: options.termDays,
    orders,
    payments,
    shipperIds: options.orders.map((order) => order.shipperId ?? null),
  }
}

const periodLabel = (start: number, due: number) => `Kỳ ${day(start).slice(8, 10)}/${day(start).slice(5, 7)} – ${day(due).slice(8, 10)}/${day(due).slice(5, 7)}`

export function createSeedReceivables(): StoredReceivable[] {
  const G = 'GIAO_TAN_NOI' as const
  return [
    // LE · theo kỳ
    makeReceivable({ id: 'demo-no-p1', kind: 'PERIOD', customerId: 'demo-kh-001', label: periodLabel(-6, 24), periodStart: -6, dueOffset: 24, termDays: 30,
      orders: [{ code: 'DEMO-DH-0001', offset: -6, amount: 1_580_000, delivery: G, shipperId: PREVIEW_SHIPPER_ID }] }),
    makeReceivable({ id: 'demo-no-p2', kind: 'PERIOD', customerId: 'demo-kh-003', label: periodLabel(-20, -5), periodStart: -20, dueOffset: -5, termDays: 15,
      orders: [{ code: 'DEMO-DH-0004', offset: -20, amount: 1_580_000 }, { code: 'DEMO-DH-0005', offset: -12, amount: 430_000 }],
      payments: [pay('demo-tt-p2a', -10, 500_000, 'TIEN_MAT', 'Nhân viên demo', 'Khách trả trước một phần')] }),
    makeReceivable({ id: 'demo-no-p3', kind: 'PERIOD', customerId: 'demo-kh-008', label: periodLabel(-30, 0), periodStart: -30, dueOffset: 0, termDays: 30,
      orders: [{ code: 'DEMO-DH-0101', offset: -30, amount: 1_580_000 }, { code: 'DEMO-DH-0102', offset: -17, amount: 430_000 }, { code: 'DEMO-DH-0103', offset: -4, amount: 1_580_000, delivery: G, shipperId: OTHER_SHIPPER_ID }] }),
    makeReceivable({ id: 'demo-no-p4', kind: 'PERIOD', customerId: 'demo-kh-010', label: periodLabel(-45, -15), periodStart: -45, dueOffset: -15, termDays: 30,
      orders: [{ code: 'DEMO-DH-0104', offset: -45, amount: 1_580_000 }, { code: 'DEMO-DH-0105', offset: -33, amount: 430_000 }],
      payments: [pay('demo-tt-p4a', -20, 1_000_000, 'TIEN_MAT', 'Nhân viên demo'), pay('demo-tt-p4b', -14, 1_010_000, 'CHUYEN_KHOAN', 'Quản lý demo', 'Tất toán kỳ')] }),
    makeReceivable({ id: 'demo-no-p5', kind: 'PERIOD', customerId: 'demo-kh-011', label: periodLabel(-50, -20), periodStart: -50, dueOffset: -20, termDays: 30,
      orders: [{ code: 'DEMO-DH-0106', offset: -50, amount: 1_580_000 }, { code: 'DEMO-DH-0107', offset: -41, amount: 1_580_000 }, { code: 'DEMO-DH-0108', offset: -28, amount: 430_000 }],
      payments: [pay('demo-tt-p5a', -22, 1_000_000, 'CHUYEN_KHOAN', 'Nhân viên demo')] }),
    // QUAN · theo đơn
    makeReceivable({ id: 'demo-no-o1', kind: 'ORDER', customerId: 'demo-kh-004', label: 'Đơn DEMO-DH-0006', dueOffset: 4, termDays: 7,
      orders: [{ code: 'DEMO-DH-0006', offset: -3, amount: 4_440_000, delivery: G, shipperId: PREVIEW_SHIPPER_ID }] }),
    makeReceivable({ id: 'demo-no-o2', kind: 'ORDER', customerId: 'demo-kh-004', label: 'Đơn DEMO-DH-0007', dueOffset: -5, termDays: 7,
      orders: [{ code: 'DEMO-DH-0007', offset: -12, amount: 5_920_000, delivery: G, shipperId: PREVIEW_SHIPPER_ID }],
      payments: [pay('demo-tt-o2a', -8, 3_000_000, 'CHUYEN_KHOAN', 'Người giao (demo 1)', 'Thu khi giao một phần')] }),
    makeReceivable({ id: 'demo-no-o3', kind: 'ORDER', customerId: 'demo-kh-006', label: 'Đơn DEMO-DH-0011', dueOffset: 1, termDays: 10,
      orders: [{ code: 'DEMO-DH-0011', offset: -9, amount: 14_240_000, delivery: G, shipperId: OTHER_SHIPPER_ID }] }),
    makeReceivable({ id: 'demo-no-o4', kind: 'ORDER', customerId: 'demo-kh-009', label: 'Đơn DEMO-DH-0109', dueOffset: 0, termDays: 7,
      orders: [{ code: 'DEMO-DH-0109', offset: -7, amount: 2_960_000, delivery: G, shipperId: PREVIEW_SHIPPER_ID }] }),
    makeReceivable({ id: 'demo-no-o5', kind: 'ORDER', customerId: 'demo-kh-009', label: 'Đơn DEMO-DH-0110', dueOffset: 6, termDays: 7,
      orders: [{ code: 'DEMO-DH-0110', offset: -1, amount: 1_580_000, delivery: G, shipperId: PREVIEW_SHIPPER_ID }] }),
    makeReceivable({ id: 'demo-no-o6', kind: 'ORDER', customerId: 'demo-kh-012', label: 'Đơn DEMO-DH-0111', dueOffset: -21, termDays: 14,
      orders: [{ code: 'DEMO-DH-0111', offset: -35, amount: 2_960_000, delivery: G, shipperId: OTHER_SHIPPER_ID }] }),
    makeReceivable({ id: 'demo-no-o7', kind: 'ORDER', customerId: 'demo-kh-015', label: 'Đơn DEMO-DH-0112', dueOffset: -7, termDays: 7,
      orders: [{ code: 'DEMO-DH-0112', offset: -14, amount: 1_480_000, delivery: G, shipperId: PREVIEW_SHIPPER_ID }],
      payments: [pay('demo-tt-o7a', -6, 1_480_000, 'TIEN_MAT', 'Người giao (demo 1)', 'Thu đủ khi giao')] }),
  ]
}
