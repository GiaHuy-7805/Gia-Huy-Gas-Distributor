import { formatQuantity, formatVnd } from '../../../shared/utils/format'
import type {
  CreditApproval,
  CreditEvaluation,
  Customer,
  DeliveryMode,
  DraftLine,
  IssueCode,
  LinePreview,
  OrderConfig,
  OrderIssue,
  OrderPreview,
  OrderWarning,
  PaymentInput,
  Product,
} from '../types'
import { resolveAppliedPrice } from './pricing'
import { getSituationEffect, getSituationMismatchWarning } from './situations'

/**
 * PREVIEW tính tiền cho trải nghiệm quầy bán. KHÔNG phải số liệu chính thức:
 * backend tính tiền cuối cùng, áp giá và chụp lại vào dòng đơn (BR-08, BR-09, BR-21).
 * Mọi số tiền là VND số nguyên.
 */

export const MAX_LINE_QUANTITY = 999

const sum = (values: readonly number[]): number => values.reduce((total, value) => total + value, 0)

export function isValidQuantity(quantity: number): boolean {
  return Number.isInteger(quantity) && quantity >= 1 && quantity <= MAX_LINE_QUANTITY
}

/** Tiền cọc mỗi bình theo loại bình trong cấu hình (BR-05b); sản phẩm không có vỏ thì không có cọc. */
export function getDepositPerUnit(product: Pick<Product, 'hasContainer' | 'category'>, config: OrderConfig): number {
  return product.hasContainer ? (config.containerDepositByCategory[product.category] ?? 0) : 0
}

export interface PreviewInput {
  customer: Customer | null
  lines: readonly DraftLine[]
  config: OrderConfig
  payment: PaymentInput
  /** `yyyy-MM-dd` giờ Việt Nam: ngày xét hiệu lực giá. */
  dateKey: string
}

export function calculatePreview({ customer, lines, config, payment, dateKey }: PreviewInput): OrderPreview {
  const linePreviews: LinePreview[] = lines.map((line) => {
    const price = resolveAppliedPrice(customer, line.product, dateKey)
    const quantity = isValidQuantity(line.quantity) ? line.quantity : 0
    const effect = line.product.hasContainer
      ? getSituationEffect(line.situation, quantity, getDepositPerUnit(line.product, config))
      : getSituationEffect(null, quantity, 0)
    return {
      key: line.key,
      price,
      goodsTotal: quantity * price.unitPrice,
      effect,
      stockOut: quantity,
    }
  })

  const goodsTotal = sum(linePreviews.map((line) => line.goodsTotal))
  const depositTotal = sum(linePreviews.map((line) => line.effect.deposit))
  const grandTotal = goodsTotal + depositTotal
  const paid = payment.mode === 'FULL' ? grandTotal : Math.max(0, Math.round(payment.amount))

  return {
    lines: linePreviews,
    goodsTotal,
    depositTotal,
    grandTotal,
    paid,
    debt: Math.max(0, grandTotal - paid),
    emptiesReceived: sum(linePreviews.map((line) => line.effect.emptiesReceived)),
    containerDebtDelta: sum(linePreviews.map((line) => line.effect.containerDebtDelta)),
  }
}

/**
 * BR-10: đơn làm tổng nợ vượt hạn mức bị chặn trừ khi ADMIN/MANAGER duyệt.
 * Khách không được phép ghi nợ thì mọi khoản còn nợ đều bị chặn.
 */
export function evaluateCredit(customer: Customer | null, preview: OrderPreview): CreditEvaluation {
  const newDebt = preview.debt
  const currentDebt = customer?.currentDebt ?? 0
  const limit = customer?.creditLimit ?? 0
  const debtAfter = currentDebt + newDebt

  if (!customer || newDebt <= 0) {
    return { status: 'NONE', newDebt, debtAfter, limit, exceededBy: 0, minPaymentToFit: null }
  }
  if (!customer.allowCredit) {
    return { status: 'NOT_ALLOWED', newDebt, debtAfter, limit, exceededBy: 0, minPaymentToFit: preview.grandTotal }
  }
  const exceededBy = Math.max(0, debtAfter - limit)
  if (exceededBy === 0) {
    return { status: 'OK', newDebt, debtAfter, limit, exceededBy: 0, minPaymentToFit: null }
  }
  // Cần đã thu ≥ nợ hiện tại + tổng đơn − hạn mức; nếu lớn hơn tổng đơn thì thu đủ cũng không đủ.
  const required = currentDebt + preview.grandTotal - limit
  return {
    status: 'EXCEEDED',
    newDebt,
    debtAfter,
    limit,
    exceededBy,
    minPaymentToFit: required <= preview.grandTotal ? Math.max(0, required) : null,
  }
}

/** Duyệt chỉ còn hiệu lực khi nợ sau đơn không vượt mức đã được duyệt. */
export function isCreditApprovalValid(approval: CreditApproval | null, credit: CreditEvaluation): boolean {
  return approval !== null && credit.status === 'EXCEEDED' && credit.debtAfter <= approval.approvedDebtAfter
}

export interface CustomerProjection {
  debtAfter: number
  borrowedContainersAfter: number
  depositHeldAfter: number
}

/** Trạng thái khách sau khi đơn hoàn thành (xem trước). */
export function projectCustomerAfter(customer: Customer, preview: OrderPreview): CustomerProjection {
  return {
    debtAfter: customer.currentDebt + preview.debt,
    borrowedContainersAfter: customer.borrowedContainers + preview.containerDebtDelta,
    depositHeldAfter: customer.depositHeld + preview.depositTotal,
  }
}

export interface ValidationInput extends PreviewInput {
  deliveryMode: DeliveryMode
  shipperId: string | null
  paymentMethodCode: string | null
  creditApproval: CreditApproval | null
}

export interface ValidationResult {
  preview: OrderPreview
  credit: CreditEvaluation
  creditApproved: boolean
  issues: readonly OrderIssue[]
  warnings: readonly OrderWarning[]
  /** Không còn lỗi chặn nào. */
  canSubmit: boolean
}

export function sumQuantityByProduct(lines: readonly DraftLine[]): Map<string, number> {
  const totals = new Map<string, number>()
  for (const line of lines) {
    if (isValidQuantity(line.quantity)) totals.set(line.product.id, (totals.get(line.product.id) ?? 0) + line.quantity)
  }
  return totals
}

export function validateOrder(input: ValidationInput): ValidationResult {
  const { customer, lines, deliveryMode, shipperId, paymentMethodCode, creditApproval } = input
  const preview = calculatePreview(input)
  const credit = evaluateCredit(customer, preview)
  const creditApproved = isCreditApprovalValid(creditApproval, credit)

  const issues: OrderIssue[] = []
  const warnings: OrderWarning[] = []
  const add = (code: IssueCode, message: string, lineKey?: string) => issues.push({ code, message, lineKey })

  if (!customer) add('NO_CUSTOMER', 'Chọn khách hàng.')
  if (lines.length === 0) add('NO_LINES', 'Thêm ít nhất một sản phẩm.')

  for (const line of lines) {
    if (!isValidQuantity(line.quantity)) {
      add('INVALID_QUANTITY', `${line.product.name}: số lượng phải là số nguyên từ 1 đến ${MAX_LINE_QUANTITY}.`, line.key)
    }
    if (!line.product.hasContainer) continue
    if (!line.situation) {
      add('MISSING_SITUATION', `${line.product.name}: chọn tình huống vỏ (V1–V4).`, line.key)
      continue
    }
    if (line.situation === 'V4' && line.customerContainer !== 'USABLE') {
      add(
        'CONTAINER_NOT_ACCEPTED',
        `${line.product.name}: vỏ khách mang đến không đạt hoặc chưa mang theo nên không nhận ở V4. Chuyển sang V3 hoặc V2.`,
        line.key,
      )
    }
    if (customer) {
      const mismatch = getSituationMismatchWarning(line.situation, customer)
      if (mismatch) warnings.push({ code: 'SITUATION_MISMATCH', message: mismatch, lineKey: line.key })
      if (line.situation === 'V2' && customer.borrowedContainers > 0) {
        warnings.push({
          code: 'ALREADY_BORROWING',
          message: `Khách đang mượn ${customer.borrowedContainers} vỏ chưa trả; đơn này nâng lên ${customer.borrowedContainers + line.quantity}.`,
          lineKey: line.key,
        })
      }
    }
  }

  // BR-04: tồn không được âm — kiểm tra theo tổng số lượng của từng sản phẩm qua mọi dòng.
  const reported = new Set<string>()
  const totals = sumQuantityByProduct(lines)
  for (const line of lines) {
    const requested = totals.get(line.product.id)
    if (requested === undefined || reported.has(line.product.id)) continue
    const available = line.product.stockFull
    if (available < 0) {
      reported.add(line.product.id)
      add('INSUFFICIENT_STOCK', `${line.product.name}: tồn kho đang ghi nhận âm (dữ liệu bất thường), không thể bán.`, line.key)
    } else if (requested > available) {
      reported.add(line.product.id)
      add(
        'INSUFFICIENT_STOCK',
        `${line.product.name}: chỉ còn ${formatQuantity(available)} ${line.product.unit}, đang chọn ${formatQuantity(requested)}.`,
        line.key,
      )
    }
  }

  if (deliveryMode === 'DELIVERY' && !shipperId) {
    add('MISSING_SHIPPER', 'Đơn giao tận nơi phải chọn người giao.')
  }

  if (preview.paid > preview.grandTotal) {
    add('OVERPAID', `Số tiền thu ${formatVnd(preview.paid)} lớn hơn tổng ${formatVnd(preview.grandTotal)}.`)
  }
  if (preview.paid > 0 && !paymentMethodCode) {
    add('MISSING_PAYMENT_METHOD', 'Chọn hình thức thanh toán cho khoản đã thu.')
  }

  if (credit.status === 'NOT_ALLOWED') {
    add('CREDIT_NOT_ALLOWED', `Khách không được phép ghi nợ nhưng còn ${formatVnd(credit.newDebt)} chưa thu. Thu đủ để tiếp tục.`)
  } else if (credit.status === 'EXCEEDED' && !creditApproved) {
    add(
      'CREDIT_EXCEEDED',
      `Nợ sau đơn ${formatVnd(credit.debtAfter)} vượt hạn mức ${formatVnd(credit.limit)} (vượt ${formatVnd(credit.exceededBy)}). Thu thêm hoặc chờ ADMIN/MANAGER duyệt.`,
    )
  }

  return { preview, credit, creditApproved, issues, warnings, canSubmit: issues.length === 0 }
}

export type PaymentStatusCode = 'DA_TRA' | 'TRA_MOT_PHAN' | 'GHI_NO'

/** Trạng thái thanh toán để hiển thị bằng StatusBadge: đủ, một phần, hoặc ghi nợ toàn bộ. */
export function getPaymentStatus(paid: number, grandTotal: number): PaymentStatusCode {
  if (paid >= grandTotal) return 'DA_TRA'
  return paid > 0 ? 'TRA_MOT_PHAN' : 'GHI_NO'
}
