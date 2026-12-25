import { defaultShellAllocations } from '../lib/shellPricing'
import type { ConfirmShellInput, OrderDetail, ShellAllocation } from '../types'

/** Chỉ dùng trong test: dựng đầu vào nút "Vỏ" từ đơn, đổi cách chia từng loại bình. */
export function shellInput(
  order: Pick<OrderDetail, 'lines'>,
  mode: 'buy' | 'exchange' | 'borrow',
  buybacks: ConfirmShellInput['buybacks'] = [],
): ConfirmShellInput {
  const allocations = defaultShellAllocations(order.lines).map((item): ShellAllocation => {
    const ordered = item.buy
    return mode === 'exchange' ? { ...item, buy: 0, exchange: ordered } : mode === 'borrow' ? { ...item, buy: 0, borrow: ordered } : item
  })
  return { allocations, buybacks }
}
