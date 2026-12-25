import type { ConfirmShellInput, OrderDetail, OrderLine, OrderShellState, Product, ShellAdjustment, ShellPricing, StaffRef } from '../types'
import { orderTotalOf, storePayoutOf } from './orderAmounts'
import { buildShellConfirmation, shellQuantityOf } from './shellPricing'

/** Phần tính thuần của hộp Xác nhận; giao diện và mock dùng chung để số xem trước khớp số ghi. */

export interface Shortage {
  lineId: string
  productName: string
  requested: number
  available: number
}

export interface LineWithProduct extends OrderLine {
  productId?: string
}

export const productOfLine = (line: LineWithProduct, products: readonly Product[]): Product | undefined =>
  products.find((product) => (line.productId ? product.id === line.productId : product.name === line.productName))

/** Phân bổ tồn hiện có cho từng dòng theo thứ tự trong đơn. */
export function findShortages(lines: readonly LineWithProduct[], products: readonly Product[]): Shortage[] {
  const left = new Map(products.map((product) => [product.id, Math.max(0, product.stockFull)]))
  return lines.flatMap((line) => {
    const product = productOfLine(line, products)
    if (!product) return []
    const available = Math.min(line.quantity, left.get(product.id) ?? 0)
    left.set(product.id, (left.get(product.id) ?? 0) - available)
    return available < line.quantity ? [{ lineId: line.id, productName: line.productName, requested: line.quantity, available }] : []
  })
}

const withQuantity = (line: OrderLine, quantity: number, sold: number | undefined): OrderLine => ({
  ...line,
  quantity,
  lineAmount: line.unitPrice * quantity,
  shell: line.shell ? { ...line.shell, ...(sold === undefined ? {} : { soldQuantity: sold }) } : null,
})

/** Tách đơn thành phần giao ngay (`kept`) và phần còn thiếu giao sau (`rest`). */
export function splitByShortage(lines: readonly OrderLine[], shortages: readonly Shortage[]): { kept: OrderLine[]; rest: OrderLine[] } {
  const kept: OrderLine[] = []
  const rest: OrderLine[] = []
  for (const line of lines) {
    const quantity = shortages.find((item) => item.lineId === line.id)?.available ?? line.quantity
    const sold = line.shell?.soldQuantity
    const keptSold = sold === undefined || quantity === line.quantity ? sold : Math.min(sold, quantity)
    if (quantity > 0) kept.push(withQuantity(line, quantity, keptSold))
    if (quantity < line.quantity) {
      rest.push(withQuantity(line, line.quantity - quantity, sold === undefined ? undefined : sold - (quantity > 0 ? (keptSold ?? 0) : 0)))
    }
  }
  return { kept, rest }
}

export const soldShellCharge = (lines: readonly OrderLine[]) =>
  lines.reduce((sum, line) => sum + (line.shell ? line.shell.chargePerUnit * (line.shell.soldQuantity ?? line.quantity) : 0), 0)

export interface ConfirmPlan {
  lines: readonly OrderLine[]
  shell: OrderShellState | null
  adjustments: readonly ShellAdjustment[]
  goodsAmount: number
  shellChargeAmount: number
  total: number
  payout: number
}

export function planConfirmation(
  order: OrderDetail,
  lines: readonly OrderLine[],
  shellInput: ConfirmShellInput | null,
  ctx: { pricing: ShellPricing; now: string; by: StaffRef },
): { ok: true; plan: ConfirmPlan } | { ok: false; message: string } {
  let shell = order.shell
  let adjustments = order.shellAdjustments
  if (shellQuantityOf(lines) === 0) {
    shell = null
    adjustments = []
  } else if (shellInput) {
    const result = buildShellConfirmation(shellInput, { orderId: order.id, lines, customerGroup: order.customer.group, ...ctx })
    if (!result.ok) return result
    shell = result.state
    adjustments = result.adjustments
  } else if (!shell || shell.status === 'CHUA_XAC_NHAN') {
    return { ok: false, message: 'Chưa xác nhận vỏ cho đơn này.' }
  }
  const parts = {
    goodsAmount: lines.reduce((sum, line) => sum + line.lineAmount - line.discountAmount, 0),
    shellChargeAmount: soldShellCharge(lines),
    shellAdjustments: adjustments,
  }
  const paid = order.payments.reduce((sum, payment) => sum + payment.amount, 0)
  return { ok: true, plan: { lines, shell, adjustments, ...parts, total: orderTotalOf(parts), payout: storePayoutOf(parts, paid) } }
}
