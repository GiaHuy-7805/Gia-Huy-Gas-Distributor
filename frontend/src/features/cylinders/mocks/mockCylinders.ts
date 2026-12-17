import { getOrderStore } from '../../orders/mocks/orderStore'
import { MOCK_STAFF } from '../../../shared/mocks/mockDirectory'
import type { CylinderType, ShellDebt, ShellDeposit, ShellStatus } from '../types'

/**
 * DỮ LIỆU DEMO. Nợ vỏ được suy ra từ chính các đơn trong kho chung (`orderStore`) mà quản lý đã xác nhận "Mượn vỏ",
 * nên mã đơn liên quan mở được ở trang Đơn hàng.
 */
const DAY = 24 * 60 * 60 * 1000

export const DEFAULT_SHELL_STATUSES: readonly ShellStatus[] = [
  { code: 'CHUA_THU_HOI', name: 'Chưa thu hồi', description: 'Khách đang mượn vỏ, chưa trả.', isSystem: true, active: true },
  { code: 'DA_THU_HOI', name: 'Đã thu hồi', description: 'Khách đã trả đủ vỏ.', isSystem: true, active: true },
]

/** Nợ vỏ kèm mã người giao của đơn gốc để lọc phạm vi SHIPPER; không đưa ra giao diện. */
export interface SeedDebt extends Omit<ShellDebt, 'statusName'> {
  shipperId: string | null
}

export interface CylinderSeed {
  debts: SeedDebt[]
  deposits: ShellDeposit[]
}


/** Cọc vỏ là dữ liệu CŨ (đơn mới không còn phát sinh cọc): giữ vài khoản để xem lại ở tab Cọc vỏ / Hoàn cọc. */
const LEGACY_DEPOSITS = [
  { customerId: 'c-le-thu', cylinderType: 'LON' as CylinderType, amount: 1_000_000, daysAgo: 4 },
  { customerId: 'c-le-my', cylinderType: 'NHO' as CylinderType, amount: 500_000, daysAgo: 20 },
  { customerId: 'c-le-le', cylinderType: 'NHO' as CylinderType, amount: 500_000, daysAgo: 13, refunded: true },
]

export function buildCylinderSeed(now: number = Date.now()): CylinderSeed {
  const debts: SeedDebt[] = []
  const deposits: ShellDeposit[] = []
  const { orders } = getOrderStore()

  // Nợ vỏ sinh ra khi quản lý xác nhận "Mượn vỏ" trên đơn (chỉ khách quán), tính theo số lượng còn thiếu.
  for (const order of orders) {
    if (order.status === 'HUY' || order.shell?.status !== 'MUON_VO') continue
    const at = order.shell.confirmedAt ?? order.createdAt
    let returned = order.shell.returnedQuantity ?? 0
    for (const line of order.lines) {
      if (!line.shell) continue
      const back = Math.min(line.quantity, returned)
      returned -= back
      debts.push({
        id: `debt-${line.id}`, customer: order.customer, cylinderType: line.shell.size, productName: line.productName,
        quantity: line.quantity, returnedQuantity: back, outstandingQuantity: line.quantity - back, borrowedAt: at,
        order: { id: order.id, code: order.code }, statusCode: back < line.quantity ? 'CHUA_THU_HOI' : 'DA_THU_HOI', returns: [], shipperId: order.shipper?.id ?? null,
      })
    }
  }

  for (const legacy of LEGACY_DEPOSITS) {
    const order = orders.find((item) => item.customer.id === legacy.customerId && item.status === 'HOAN_THANH')
    if (!order) continue
    const receivedAt = new Date(now - legacy.daysAgo * DAY).toISOString()
    const base = { id: `dep-legacy-${legacy.customerId}`, customer: order.customer, cylinderType: legacy.cylinderType, productName: legacy.cylinderType === 'LON' ? 'Vỏ bình lớn 45kg' : 'Vỏ bình nhỏ 12kg', quantity: 1, order: { id: order.id, code: order.code }, amount: legacy.amount, receivedAt }
    deposits.push(legacy.refunded
      ? { ...base, status: 'DA_HOAN', refund: { refundedAt: new Date(now - 5 * DAY).toISOString(), amount: legacy.amount, method: 'Tiền mặt', refundedBy: MOCK_STAFF.manager, note: 'Khách ngừng dùng gas, trả đủ vỏ.' } }
      : { ...base, status: 'DANG_GIU', refund: null })
  }


  return { debts, deposits }
}