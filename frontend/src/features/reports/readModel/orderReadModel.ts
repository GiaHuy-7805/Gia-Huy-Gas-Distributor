import { toVietnamDateKey } from '../../../shared/utils/format'
import type { CustomerGroup, OrderDetail } from '../../orders/types'

const DAY_MS = 24 * 60 * 60 * 1000

export const dateKeyOf = (value: string | number | Date): string => toVietnamDateKey(value) ?? ''

export function revenueOf(order: OrderDetail): number {
  return order.status === 'HOAN_THANH' ? order.goodsAmount : 0
}

export function completedAtOf(order: OrderDetail): string | null {
  if (order.status !== 'HOAN_THANH') return null
  const event = [...order.events].reverse().find((item) => item.type === 'HOAN_THANH')
  return event?.at ?? order.invoice?.issuedAt ?? order.createdAt
}

export interface CompletedOrder {
  order: OrderDetail
  completedAt: string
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

export function cancelledDayOf(order: OrderDetail): string | null {
  return order.status === 'HUY' ? dateKeyOf(order.cancellation?.cancelledAt ?? order.createdAt) : null
}

export interface DebtRecord {
  orderId: string
  orderCode: string
  customerId: string
  customerName: string
  customerPhone: string
  group: CustomerGroup
  amount: number
  dueDate: string | null
}

export function dueDateOf(order: OrderDetail): string | null {
  if (order.debtDueDate) return dateKeyOf(order.debtDueDate)
  if (order.customer.group === 'LE' && order.debtPeriodDays !== null) {
    const created = Date.parse(order.createdAt)
    if (Number.isFinite(created)) return dateKeyOf(created + order.debtPeriodDays * DAY_MS)
  }
  return null
}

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

export interface BorrowedShellRecord {
  customerId: string
  customerName: string
  shellCount: number
  since: string
}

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
