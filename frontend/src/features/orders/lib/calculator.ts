import { formatQuantity } from '../../../shared/utils/format'
import type { Customer, DraftLine, IssueCode, LinePreview, OrderConfig, OrderIssue, OrderPreview } from '../types'
import { resolveAppliedPrice } from './pricing'
import { categoryToShellSize, shellChargeForLine } from './shellPricing'

/**
 * PREVIEW tính tiền cho form tạo đơn nháp. KHÔNG phải số liệu chính thức:
 * backend tính tiền cuối cùng, áp giá và chụp lại vào dòng đơn (BR-08, BR-09, BR-21).
 * Mọi số tiền là VND số nguyên.
 *
 * Đơn nháp = tiền hàng + (giá vỏ bán theo cỡ × số lượng) cho mỗi sản phẩm có vỏ.
 * Không có tình huống vỏ V1–V4, không thanh toán, không hạn mức nợ ở bước này.
 */
export const MAX_LINE_QUANTITY = 999

const sum = (values: readonly number[]): number => values.reduce((total, value) => total + value, 0)

export function isValidQuantity(quantity: number): boolean {
  return Number.isInteger(quantity) && quantity >= 1 && quantity <= MAX_LINE_QUANTITY
}

export interface PreviewInput {
  customer: Customer | null
  lines: readonly DraftLine[]
  config: OrderConfig
  /** `yyyy-MM-dd` giờ Việt Nam: ngày xét hiệu lực giá. */
  dateKey: string
}

export function calculatePreview({ customer, lines, config, dateKey }: PreviewInput): OrderPreview {
  const linePreviews: LinePreview[] = lines.map((line) => {
    const price = resolveAppliedPrice(customer, line.product, dateKey)
    const quantity = isValidQuantity(line.quantity) ? line.quantity : 0
    const shellSize = line.product.hasContainer ? categoryToShellSize(line.product.category) : null
    return {
      key: line.key,
      price,
      goodsTotal: quantity * price.unitPrice,
      shellSize,
      shellCharge: shellChargeForLine(config.shellPricing, shellSize, line.shellCount ?? quantity),
      stockOut: quantity,
    }
  })
  const goodsTotal = sum(linePreviews.map((line) => line.goodsTotal))
  const shellChargeTotal = sum(linePreviews.map((line) => line.shellCharge))
  return {
    lines: linePreviews,
    goodsTotal,
    shellChargeTotal,
    shellQuantity: sum(lines.map((line, index) => (linePreviews[index]?.shellSize && isValidQuantity(line.quantity) ? line.quantity : 0))),
    grandTotal: goodsTotal + shellChargeTotal,
  }
}

export function sumQuantityByProduct(lines: readonly DraftLine[]): Map<string, number> {
  const totals = new Map<string, number>()
  for (const line of lines) {
    if (isValidQuantity(line.quantity)) totals.set(line.product.id, (totals.get(line.product.id) ?? 0) + line.quantity)
  }
  return totals
}

export interface ValidationInput extends PreviewInput {}

export interface ValidationResult {
  preview: OrderPreview
  issues: readonly OrderIssue[]
  /** Không còn lỗi chặn nào. */
  canSubmit: boolean
}

/**
 * Kiểm tra form tạo đơn nháp. Chỉ chặn: thiếu khách/hàng, số lượng sai, vượt tồn (BR-04, quy tắc tồn hiện hành).
 * CỐ Ý không kiểm tra hạn mức nợ, hình thức thanh toán hay người giao: những việc đó không thuộc bước tạo đơn.
 */
export function validateOrder(input: ValidationInput): ValidationResult {
  const { customer, lines } = input
  const preview = calculatePreview(input)
  const issues: OrderIssue[] = []
  const add = (code: IssueCode, message: string, lineKey?: string) => issues.push({ code, message, lineKey })

  if (!customer) add('NO_CUSTOMER', 'Chọn khách hàng.')
  if (lines.length === 0) add('NO_LINES', 'Thêm ít nhất một sản phẩm.')
  for (const line of lines) {
    if (!isValidQuantity(line.quantity)) {
      add('INVALID_QUANTITY', `${line.product.name}: số lượng phải là số nguyên từ 1 đến ${MAX_LINE_QUANTITY}.`, line.key)
    }
  }

  // BR-04: tồn không được âm. Kiểm tra theo tổng số lượng của từng sản phẩm qua mọi dòng.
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
      add('INSUFFICIENT_STOCK', `${line.product.name}: chỉ còn ${formatQuantity(available)} ${line.product.unit}, đang chọn ${formatQuantity(requested)}.`, line.key)
    }
  }
  return { preview, issues, canSubmit: issues.length === 0 }
}
