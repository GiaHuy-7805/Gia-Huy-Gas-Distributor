import { getOrderStore } from '../../orders/mocks/orderStore'
import { MOCK_STAFF } from '../../../shared/mocks/mockDirectory'
import type { CylinderType, ShellDebt, ShellDeposit } from '../types'

/**
 * DỮ LIỆU DEMO. Nợ vỏ được suy ra từ chính các đơn trong kho chung (`orderStore`) mà quản lý đã xác nhận "Mượn vỏ",
 * nên mã đơn liên quan mở được ở trang Đơn hàng. Cọc vỏ chỉ là dữ liệu lịch sử.
 */
const DAY = 24 * 60 * 60 * 1000

export interface CylinderSeed {
  deposits: ShellDeposit[]
}

const SIZE_PRODUCT_NAME: Record<CylinderType, string> = { NHO: 'Vỏ bình nhỏ 12kg', LON: 'Vỏ bình lớn 45kg' }

/**
 * Nợ vỏ còn lại, suy trực tiếp từ kho đơn chung mỗi lần gọi (không giữ bản sao): với mỗi đơn chưa hủy,
 * số vỏ nợ = `shell.borrowedQuantity − (shell.returnedQuantity ?? 0)`. Chi tiết theo loại bình lấy từ
 * `shell.allocations[].borrow`; số đã thu lại được trừ lần lượt theo thứ tự allocations. Một đơn có thể vừa mua,
 * vừa đổi, vừa mượn: chỉ phần `borrow` được tính, mỗi (đơn, loại bình) đúng một khoản nợ nên không đếm lặp.
 */
export function buildOpenShellDebts(): ShellDebt[] {
  const debts: ShellDebt[] = []
  for (const order of getOrderStore().orders) {
    const shell = order.shell
    if (order.status === 'HUY' || !shell || shell.borrowedQuantity <= 0) continue
    const borrowedAt = shell.confirmedAt ?? order.createdAt
    const parts: { size: CylinderType; borrowed: number }[] = shell.allocations
      .filter((allocation) => allocation.borrow > 0)
      .map((allocation) => ({ size: allocation.size, borrowed: allocation.borrow }))
    if (parts.length === 0) {
      const size = order.lines.find((line) => line.shell)?.shell?.size
      if (size) parts.push({ size, borrowed: shell.borrowedQuantity })
    }
    let returned = Math.min(shell.returnedQuantity ?? 0, shell.borrowedQuantity)
    for (const part of parts) {
      const back = Math.min(part.borrowed, returned)
      returned -= back
      if (part.borrowed - back <= 0) continue
      const names = [...new Set(order.lines.filter((line) => line.shell?.size === part.size).map((line) => line.productName))]
      debts.push({
        id: `debt-${order.id}-${part.size}`,
        customer: order.customer,
        cylinderType: part.size,
        productName: names.join(', ') || SIZE_PRODUCT_NAME[part.size],
        quantity: part.borrowed,
        returnedQuantity: back,
        outstandingQuantity: part.borrowed - back,
        borrowedAt,
        order: { id: order.id, code: order.code },
      })
    }
  }
  return debts
}

/** Cọc vỏ là dữ liệu CŨ (đơn mới không còn phát sinh cọc): giữ vài khoản để xem lại ở tab Cọc vỏ / Hoàn cọc. */
const LEGACY_DEPOSITS = [
  { customerId: 'c-le-thu', cylinderType: 'LON' as CylinderType, amount: 1_000_000, daysAgo: 4 },
  { customerId: 'c-le-my', cylinderType: 'NHO' as CylinderType, amount: 500_000, daysAgo: 20 },
  { customerId: 'c-le-le', cylinderType: 'NHO' as CylinderType, amount: 500_000, daysAgo: 13, refunded: true },
]

export function buildCylinderSeed(now: number = Date.now()): CylinderSeed {
  const deposits: ShellDeposit[] = []
  const { orders } = getOrderStore()

  for (const legacy of LEGACY_DEPOSITS) {
    const order = orders.find((item) => item.customer.id === legacy.customerId && item.status === 'HOAN_THANH')
    if (!order) continue
    const receivedAt = new Date(now - legacy.daysAgo * DAY).toISOString()
    const base = { id: `dep-legacy-${legacy.customerId}`, customer: order.customer, cylinderType: legacy.cylinderType, productName: legacy.cylinderType === 'LON' ? 'Vỏ bình lớn 45kg' : 'Vỏ bình nhỏ 12kg', quantity: 1, order: { id: order.id, code: order.code }, amount: legacy.amount, receivedAt }
    deposits.push(legacy.refunded
      ? { ...base, status: 'DA_HOAN', refund: { refundedAt: new Date(now - 5 * DAY).toISOString(), amount: legacy.amount, method: 'Tiền mặt', refundedBy: MOCK_STAFF.manager, note: 'Khách ngừng dùng gas, trả đủ vỏ.' } }
      : { ...base, status: 'DANG_GIU', refund: null })
  }


  return { deposits }
}