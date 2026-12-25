import { formatQuantity, formatVnd } from '../../shared/utils/format'
import { BUYBACK_CONDITION_LABELS, SHELL_SIZE_LABELS, sumAdjustments } from './lib/shellPricing'
import type { OrderDetail } from './types'

/** Mô tả tác động lên vỏ và tiền của đơn theo cách quản lý đã xác nhận vỏ. Chỉ mô tả, không tính tiền. */
export function describeShellEffect(order: OrderDetail): string | null {
  const shell = order.shell
  if (!shell) return null
  if (shell.status === 'CHUA_XAC_NHAN') {
    return `Chưa xác nhận vỏ. Đơn đang tính sẵn tiền vỏ ${formatVnd(order.shellChargeAmount)} cho ${formatQuantity(shell.quantity)} vỏ; xác nhận sau khi người giao về báo lại.`
  }
  const parts = shell.allocations.flatMap((item) => {
    const label = SHELL_SIZE_LABELS[item.size]
    return [
      item.buy > 0 ? `mua ${formatQuantity(item.buy)} vỏ ${label} (giữ tiền vỏ)` : null,
      item.exchange > 0 ? `đổi ${formatQuantity(item.exchange)} vỏ ${label} (bỏ tiền vỏ)` : null,
      item.borrow > 0 ? `mượn ${formatQuantity(item.borrow)} vỏ ${label} (bỏ tiền vỏ, ghi nợ vỏ, không nợ tiền vỏ)` : null,
    ].filter((text): text is string => text !== null)
  })
  const buybacks = shell.buybacks.map((item) => `${formatQuantity(item.quantity)} vỏ ${SHELL_SIZE_LABELS[item.size]} (${BUYBACK_CONDITION_LABELS[item.condition].toLowerCase()}, ${formatVnd(item.unitPrice)}/vỏ)`)
  const text = [`Vỏ: ${parts.join('; ')}.`]
  if (buybacks.length > 0) text.push(`Thu vỏ dư của khách: ${buybacks.join('; ')}, trừ ${formatVnd(-order.shellAdjustments.filter((item) => item.kind === 'TRU_THU_MUA_VO').reduce((sum, item) => sum + item.amount, 0))} vào đơn.`)
  if (order.storePayoutAmount > 0) text.push(`Tiền thu mua vỏ lớn hơn số khách phải trả: cửa hàng trả lại khách ${formatVnd(order.storePayoutAmount)}.`)
  return text.join(' ')
}

/** Tác động hoàn lại khi hủy đơn ĐÃ hoàn thành (BR-18). */
export function describeShellReversal(order: OrderDetail): string | null {
  const shell = order.shell
  if (!shell || shell.status === 'CHUA_XAC_NHAN') return null
  const exchanged = shell.allocations.reduce((sum, item) => sum + item.exchange, 0)
  const lines: string[] = []
  if (exchanged > 0) lines.push(`Vỏ rỗng trong kho −${formatQuantity(exchanged)}.`)
  if (shell.borrowedQuantity > 0) lines.push(`Bỏ ghi nhận khách nợ ${formatQuantity(shell.borrowedQuantity)} vỏ.`)
  const bought = shell.buybacks.reduce((sum, item) => sum + item.quantity, 0)
  if (bought > 0) lines.push(`Vỏ thu mua trong kho −${formatQuantity(bought)}; khoản ${formatVnd(-sumAdjustments(order.shellAdjustments.filter((item) => item.kind === 'TRU_THU_MUA_VO')))} đã trừ vào đơn cần đối chiếu lại với khách.`)
  if (order.storePayoutAmount > 0) lines.push(`Khoản cửa hàng đã trả khách ${formatVnd(order.storePayoutAmount)} cần đối chiếu lại.`)
  return lines.length > 0 ? lines.join(' ') : null
}

export function stockQuantities(order: OrderDetail): { fullCylinders: number; otherItems: number } {
  return order.lines.reduce(
    (sum, line) => (line.shell ? { ...sum, fullCylinders: sum.fullCylinders + line.quantity } : { ...sum, otherItems: sum.otherItems + line.quantity }),
    { fullCylinders: 0, otherItems: 0 },
  )
}
