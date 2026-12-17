import type {
  ConfirmShellInput, OrderLine, OrderShellState, ProductCategory, ShellAdjustment, ShellBuyback,
  ShellBuybackCondition, ShellPricing, ShellSize, StaffRef,
} from '../types'

/** Bình 12kg là bình nhỏ, bình 45kg là bình lớn. */
export const SHELL_SIZE_LABELS: Record<ShellSize, string> = { NHO: 'Bình nhỏ 12kg', LON: 'Bình lớn 45kg' }
export const SHELL_SIZES: readonly ShellSize[] = ['NHO', 'LON']

export const BUYBACK_CONDITION_LABELS: Record<ShellBuybackCondition, string> = {
  CUNG_HANG_MOI: 'Cùng hãng, còn mới',
  CUNG_HANG_CU: 'Cùng hãng, đã cũ',
  KHAC_HANG: 'Khác hãng',
}
export const BUYBACK_CONDITIONS: readonly ShellBuybackCondition[] = ['CUNG_HANG_MOI', 'CUNG_HANG_CU', 'KHAC_HANG']

/** Giá mặc định theo thống nhất: vỏ bán 250.000đ; thu mua theo bảng 3 mức. Admin chỉnh ở Cài đặt. */
export const DEFAULT_SHELL_PRICING: ShellPricing = {
  salePrice: { NHO: 250_000, LON: 250_000 },
  buyback: {
    CUNG_HANG_MOI: { NHO: 150_000, LON: 1_500_000 },
    CUNG_HANG_CU: { NHO: 120_000, LON: 1_200_000 },
    KHAC_HANG: { NHO: 100_000, LON: 1_000_000 },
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

/** Tiền vỏ cộng sẵn cho một dòng hàng: số bình × giá vỏ bán theo loại bình. */
export function shellChargeForLine(pricing: ShellPricing, size: ShellSize | null, quantity: number): number {
  return size && Number.isInteger(quantity) && quantity > 0 ? shellSalePrice(pricing, size) * quantity : 0
}

export function shellQuantityOf(lines: readonly Pick<OrderLine, 'shell' | 'quantity'>[]): number {
  return lines.reduce((sum, line) => sum + (line.shell ? line.quantity : 0), 0)
}

export const sumAdjustments = (adjustments: readonly Pick<ShellAdjustment, 'amount'>[]): number =>
  adjustments.reduce((sum, item) => sum + item.amount, 0)

export type ShellConfirmation =
  | { ok: true; state: OrderShellState; adjustments: ShellAdjustment[] }
  | { ok: false; message: string }

interface ConfirmContext {
  orderId: string
  shellQuantity: number
  shellChargeAmount: number
  pricing: ShellPricing
  now: string
  by: StaffRef
}

/**
 * Quy đổi lựa chọn ở nút "Vỏ" thành trạng thái vỏ và khoản điều chỉnh tiền vỏ.
 * - Đã thu: bỏ toàn bộ tiền vỏ đã tính sẵn.
 * - Mượn vỏ: chỉ ghi nhận nợ vỏ, không đổi tiền đơn.
 * - Thu vỏ mới: trừ vào đơn theo giá thu mua của từng tình trạng vỏ; không đụng tiền vỏ tính sẵn.
 * Quy tắc "chỉ khách quán được mượn vỏ" do service kiểm tra vì cần biết nhóm khách.
 */
export function buildShellConfirmation(input: ConfirmShellInput, ctx: ConfirmContext): ShellConfirmation {
  const base = { quantity: ctx.shellQuantity, confirmedAt: ctx.now, confirmedBy: ctx.by, note: input.note?.trim() || undefined }
  switch (input.status) {
    case 'DA_THU': {
      const adjustments: ShellAdjustment[] = ctx.shellChargeAmount > 0
        ? [{ id: `${ctx.orderId}-adj-1`, kind: 'BO_TIEN_VO', amount: -ctx.shellChargeAmount, quantity: ctx.shellQuantity, size: null, condition: null, at: ctx.now, by: ctx.by }]
        : []
      return { ok: true, state: { ...base, status: 'DA_THU', buybacks: [] }, adjustments }
    }
    case 'MUON_VO':
      return { ok: true, state: { ...base, status: 'MUON_VO', buybacks: [] }, adjustments: [] }
    case 'THU_VO_MOI': {
      if (input.buybacks.length === 0) return { ok: false, message: 'Chọn ít nhất một vỏ để thu mua.' }
      const buybacks: ShellBuyback[] = []
      for (const item of input.buybacks) {
        if (!Number.isInteger(item.quantity) || item.quantity <= 0) return { ok: false, message: 'Số vỏ thu mua phải là số nguyên lớn hơn 0.' }
        buybacks.push({ ...item, unitPrice: shellBuybackPrice(ctx.pricing, item.condition, item.size) })
      }
      const adjustments: ShellAdjustment[] = buybacks.map((item, index) => ({
        id: `${ctx.orderId}-adj-${index + 1}`, kind: 'TRU_THU_MUA_VO', amount: -(item.unitPrice * item.quantity),
        quantity: item.quantity, size: item.size, condition: item.condition, at: ctx.now, by: ctx.by,
      }))
      return { ok: true, state: { ...base, status: 'THU_VO_MOI', buybacks }, adjustments }
    }
  }
}
