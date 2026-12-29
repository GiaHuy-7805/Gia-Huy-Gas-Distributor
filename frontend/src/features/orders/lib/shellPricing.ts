import type {
  ConfirmShellInput, CustomerGroup, OrderLine, OrderShellState, OrderShellStatus, ProductCategory, ShellAdjustment, ShellAllocation,
  ShellBuyback, ShellBuybackCondition, ShellPricing, ShellSize, StaffRef,
} from '../types'

export const SHELL_SIZE_LABELS: Record<ShellSize, string> = { NHO: 'Bình nhỏ 12kg', LON: 'Bình lớn 45kg' }
export const SHELL_SIZES: readonly ShellSize[] = ['NHO', 'LON']

export const BUYBACK_CONDITION_LABELS: Record<ShellBuybackCondition, string> = {
  CUNG_HANG_MOI: 'Cùng hãng, còn mới',
  CUNG_HANG_CU: 'Cùng hãng, đã cũ',
  KHAC_HANG: 'Khác hãng',
}
export const BUYBACK_CONDITIONS: readonly ShellBuybackCondition[] = ['CUNG_HANG_MOI', 'CUNG_HANG_CU', 'KHAC_HANG']

export const DEFAULT_SHELL_PRICING: ShellPricing = {
  salePrice: { NHO: 250_000, LON: 1_500_000 },
  buyback: {
    CUNG_HANG_MOI: { NHO: 150_000, LON: 1_200_000 },
    CUNG_HANG_CU: { NHO: 120_000, LON: 1_000_000 },
    KHAC_HANG: { NHO: 100_000, LON: 800_000 },
  },
}

export function categoryToShellSize(category: ProductCategory): ShellSize | null {
  if (category === 'GAS_NHO') return 'NHO'
  if (category === 'GAS_LON') return 'LON'
  return null
}

export const shellSalePrice = (pricing: ShellPricing, size: ShellSize): number => pricing.salePrice[size]
export const shellBuybackPrice = (pricing: ShellPricing, condition: ShellBuybackCondition, size: ShellSize): number =>
  pricing.buyback[condition][size]

export function shellChargeForLine(pricing: ShellPricing, size: ShellSize | null, quantity: number): number {
  return size && Number.isInteger(quantity) && quantity > 0 ? shellSalePrice(pricing, size) * quantity : 0
}

export function shellQuantityOf(lines: readonly Pick<OrderLine, 'shell' | 'quantity'>[]): number {
  return lines.reduce((sum, line) => sum + (line.shell ? line.quantity : 0), 0)
}

export const sumAdjustments = (adjustments: readonly Pick<ShellAdjustment, 'amount'>[]): number =>
  adjustments.reduce((sum, item) => sum + item.amount, 0)

export function shellSizesOfLines(lines: readonly Pick<OrderLine, 'shell' | 'quantity'>[]): { size: ShellSize; ordered: number; charged: number; chargePerUnit: number }[] {
  const bySize = new Map<ShellSize, { size: ShellSize; ordered: number; charged: number; chargePerUnit: number }>()
  for (const line of lines) {
    if (!line.shell) continue
    const entry = bySize.get(line.shell.size) ?? { size: line.shell.size, ordered: 0, charged: 0, chargePerUnit: line.shell.chargePerUnit }
    entry.ordered += line.quantity
    entry.charged += line.shell.soldQuantity ?? line.quantity
    bySize.set(line.shell.size, entry)
  }
  return SHELL_SIZES.flatMap((size) => (bySize.has(size) ? [bySize.get(size)!] : []))
}

export function defaultShellAllocations(lines: readonly Pick<OrderLine, 'shell' | 'quantity'>[]): ShellAllocation[] {
  return shellSizesOfLines(lines).map(({ size, ordered }) => ({ size, buy: ordered, exchange: 0, borrow: 0 }))
}

export function summarizeShellStatus(allocations: readonly ShellAllocation[]): Exclude<OrderShellStatus, 'CHUA_XAC_NHAN'> {
  if (allocations.some((item) => item.borrow > 0)) return 'MUON_VO'
  if (allocations.some((item) => item.exchange > 0)) return 'DA_THU'
  return 'MUA_VO'
}

export type ShellConfirmation =
  | { ok: true; state: OrderShellState; adjustments: ShellAdjustment[]; baseAdjustmentTotal: number }
  | { ok: false; message: string }

interface ConfirmContext {
  orderId: string
  lines: readonly (Pick<OrderLine, 'shell' | 'quantity'> & { id?: string })[]
  pricing: ShellPricing
  customerGroup: CustomerGroup
  now: string
  by: StaffRef
}

const isCount = (value: number) => Number.isInteger(value) && value >= 0

export function buildShellConfirmation(input: ConfirmShellInput, ctx: ConfirmContext): ShellConfirmation {
  const sizes = shellSizesOfLines(ctx.lines)
  if (sizes.length === 0) return { ok: false, message: 'Đơn này không có hàng kèm vỏ.' }

  const byLine = input.allocations.some((item) => item.lineId !== undefined)
  const units = byLine
    ? ctx.lines.flatMap((line) => (line.shell && line.id ? [{ lineId: line.id as string | undefined, size: line.shell.size, ordered: line.quantity, charged: line.shell.soldQuantity ?? line.quantity, chargePerUnit: line.shell.chargePerUnit }] : []))
    : sizes.map((info) => ({ lineId: undefined as string | undefined, ...info }))
  const allocations: ShellAllocation[] = []
  for (const info of units) {
    const given = input.allocations.filter((item) => item.size === info.size && item.lineId === info.lineId)
    if (given.length !== 1) return { ok: false, message: `Chia số vỏ cho ${SHELL_SIZE_LABELS[info.size]} đúng một lần.` }
    const { buy, exchange, borrow } = given[0]!
    if (![buy, exchange, borrow].every(isCount)) return { ok: false, message: 'Số vỏ phải là số nguyên không âm.' }
    if (exchange + borrow !== Math.max(0, info.ordered - buy) || (buy > info.ordered && buy > info.charged)) {
      return { ok: false, message: `${SHELL_SIZE_LABELS[info.size]}: mua + đổi + mượn phải bằng ${info.ordered} bình đã đặt (đang là ${buy + exchange + borrow}).` }
    }
    allocations.push({ ...(info.lineId ? { lineId: info.lineId } : {}), size: info.size, buy, exchange, borrow })
  }
  if (input.allocations.some((item) => !sizes.some((info) => info.size === item.size))) {
    return { ok: false, message: 'Chỉ chia số vỏ cho loại bình có trong đơn.' }
  }
  const borrowedQuantity = allocations.reduce((sum, item) => sum + item.borrow, 0)
  if (ctx.customerGroup === 'VANG_LAI' && borrowedQuantity > 0) {
    return { ok: false, message: 'Khách vãng lai không được nợ vỏ; cần đổi vỏ hoặc mua vỏ kèm theo.' }
  }

  const buybacks: ShellBuyback[] = []
  for (const item of input.buybacks) {
    if (!sizes.some((info) => info.size === item.size)) {
      return { ok: false, message: `Đơn không có bình ${SHELL_SIZE_LABELS[item.size]} nên không thu mua loại vỏ này.` }
    }
    if (!Number.isInteger(item.quantity) || item.quantity <= 0) return { ok: false, message: 'Số vỏ thu mua phải là số nguyên lớn hơn 0.' }
    buybacks.push({ ...item, unitPrice: shellBuybackPrice(ctx.pricing, item.condition, item.size) })
  }

  const adjustments: ShellAdjustment[] = []
  let baseAdjustmentTotal = 0
  allocations.forEach((item, index) => {
    const info = units[index]!
    const delta = item.buy - info.charged
    if (delta === 0) return
    const amount = delta * info.chargePerUnit
    baseAdjustmentTotal += amount
    adjustments.push({ id: `${ctx.orderId}-adj-${adjustments.length + 1}`, kind: delta < 0 ? 'BO_TIEN_VO' : 'THEM_TIEN_VO', amount, quantity: Math.abs(delta), size: item.size, condition: null, at: ctx.now, by: ctx.by })
  })
  for (const item of buybacks) {
    adjustments.push({
      id: `${ctx.orderId}-adj-${adjustments.length + 1}`, kind: 'TRU_THU_MUA_VO', amount: -(item.unitPrice * item.quantity),
      quantity: item.quantity, size: item.size, condition: item.condition, at: ctx.now, by: ctx.by,
    })
  }
  const state: OrderShellState = {
    status: summarizeShellStatus(allocations),
    quantity: sizes.reduce((sum, info) => sum + info.ordered, 0),
    confirmedAt: ctx.now,
    confirmedBy: ctx.by,
    allocations,
    borrowedQuantity,
    buybacks,
    note: input.note?.trim() || undefined,
  }
  return { ok: true, state, adjustments, baseAdjustmentTotal }
}
