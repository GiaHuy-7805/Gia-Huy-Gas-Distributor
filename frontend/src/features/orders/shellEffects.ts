import { formatQuantity, formatVnd } from '../../shared/utils/format'
import { BUYBACK_CONDITION_LABELS, SHELL_SIZE_LABELS, sumAdjustments } from './lib/shellPricing'
import type { OrderDetail } from './types'

/** Mô tả tác động lên vỏ của đơn theo trạng thái vỏ quản lý đã xác nhận. Chỉ mô tả, không tính tiền. */
export function describeShellEffect(order: OrderDetail): string | null {
  const shell = order.shell
  if (!shell) return null
  const q = formatQuantity(shell.quantity)
  switch (shell.status) {
    case 'CHUA_XAC_NHAN':
      return `Chưa xác nhận vỏ. Đơn đang tính sẵn tiền vỏ ${formatVnd(order.shellChargeAmount)} cho ${q} vỏ; xác nhận sau khi người giao về báo lại.`
    case 'DA_THU':
      return `Khách đã có vỏ: đổi ${q} bình đầy lấy ${q} vỏ rỗng về. Bỏ tiền vỏ ${formatVnd(order.shellChargeAmount)} đã tính sẵn. Vỏ rỗng trong kho +${q}.`
    case 'MUON_VO':
      return `Khách mượn ${q} vỏ (chưa trả). Ghi nhận khách nợ ${q} vỏ, theo dõi ở trang Vỏ bình.`
    case 'THU_VO_MOI': {
      const parts = shell.buybacks.map((item) => `${formatQuantity(item.quantity)} ${SHELL_SIZE_LABELS[item.size]} (${BUYBACK_CONDITION_LABELS[item.condition].toLowerCase()}, ${formatVnd(item.unitPrice)}/vỏ)`)
      return `Thu vỏ mới từ khách: ${parts.join('; ')}. Trừ ${formatVnd(-sumAdjustments(order.shellAdjustments))} vào đơn.`
    }
  }
}

/** Tác động hoàn lại khi hủy đơn ĐÃ hoàn thành (BR-18). */
export function describeShellReversal(order: OrderDetail): string | null {
  const shell = order.shell
  if (!shell || shell.status === 'CHUA_XAC_NHAN') return null
  const q = formatQuantity(shell.quantity)
  switch (shell.status) {
    case 'DA_THU': return `Vỏ rỗng trong kho −${q}.`
    case 'MUON_VO': return `Bỏ ghi nhận khách nợ ${q} vỏ.`
    case 'THU_VO_MOI': {
      const bought = shell.buybacks.reduce((sum, item) => sum + item.quantity, 0)
      return `Vỏ thu mua trong kho −${formatQuantity(bought)}; khoản ${formatVnd(-sumAdjustments(order.shellAdjustments))} đã trừ vào đơn cần đối chiếu lại với khách.`
    }
  }
}

export function stockQuantities(order: OrderDetail): { fullCylinders: number; otherItems: number } {
  return order.lines.reduce(
    (sum, line) => (line.shell ? { ...sum, fullCylinders: sum.fullCylinders + line.quantity } : { ...sum, otherItems: sum.otherItems + line.quantity }),
    { fullCylinders: 0, otherItems: 0 },
  )
}
