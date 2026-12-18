import type { FieldErrors } from '../../shared/api/types'
import { formatVnd } from '../../shared/utils/format'
import { BUYBACK_CONDITIONS, BUYBACK_CONDITION_LABELS, SHELL_SIZES, SHELL_SIZE_LABELS } from '../orders/lib/shellPricing'
import type { ShellBuybackCondition, ShellSize } from '../orders/types'
import { MAX_DEBT_CYCLE_DAYS } from './constants'
import type { ChangeLine, PriceVersion, StoreProfile, SystemParameters } from './types'

const EMPTY = '—'

// ---------- Lịch sử giá (BR-25) ----------

export type PriceVersionStatus = 'CURRENT' | 'SCHEDULED' | 'SUPERSEDED'

export interface ClassifiedPriceVersion extends PriceVersion {
  status: PriceVersionStatus
}

/**
 * Phân loại các phiên bản giá theo ngày hiệu lực (chỉ để hiển thị):
 * phiên bản mới nhất có ngày áp dụng ≤ hôm nay là "đang áp dụng"; sau hôm nay là "chờ áp dụng"; còn lại là "đã thay thế".
 */
export function classifyPriceVersions(versions: readonly PriceVersion[], today: string): ClassifiedPriceVersion[] {
  const sorted = [...versions].sort((a, b) => b.effectiveFrom.localeCompare(a.effectiveFrom) || b.createdAt.localeCompare(a.createdAt))
  const currentIndex = sorted.findIndex((version) => version.effectiveFrom <= today)
  return sorted.map((version, index) => ({
    ...version,
    status: currentIndex === -1 || index < currentIndex ? 'SCHEDULED' : index === currentIndex ? 'CURRENT' : 'SUPERSEDED',
  }))
}

/** Chênh lệch giá để người dùng thấy tác động trước khi đặt (chỉ hiển thị, backend tính lại). */
export function describePriceChange(currentPrice: number, newPrice: number): string {
  const diff = newPrice - currentPrice
  if (diff === 0) return 'Không đổi so với giá hiện tại'
  const percent = currentPrice > 0 ? ` (${diff > 0 ? '+' : '−'}${Math.abs(Math.round((diff / currentPrice) * 1000) / 10)}%)` : ''
  return `${diff > 0 ? 'Tăng' : 'Giảm'} ${formatVnd(Math.abs(diff))}${percent}`
}

export function validateSchedulePrice(input: { price: number | null; effectiveFrom: string }, today: string): FieldErrors {
  const errors: FieldErrors = {}
  if (input.price === null || input.price <= 0) errors.price = 'Nhập giá bán lớn hơn 0.'
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.effectiveFrom)) errors.effectiveFrom = 'Chọn ngày bắt đầu áp dụng.'
  // GIẢ ĐỊNH: không cho đặt ngày trong quá khứ để tránh "sửa lùi" giá; cần backend xác nhận.
  else if (input.effectiveFrom < today) errors.effectiveFrom = 'Ngày áp dụng không được ở quá khứ.'
  return errors
}

// ---------- Cửa hàng ----------

export function validateStoreProfile(profile: StoreProfile): FieldErrors {
  const errors: FieldErrors = {}
  if (!profile.name.trim()) errors.name = 'Nhập tên cửa hàng.'
  else if (profile.name.trim().length > 120) errors.name = 'Tên cửa hàng tối đa 120 ký tự.'
  if (!profile.address.trim()) errors.address = 'Nhập địa chỉ cửa hàng.'
  else if (profile.address.trim().length > 255) errors.address = 'Địa chỉ tối đa 255 ký tự.'
  const phone = profile.phone.replace(/[\s.-]/g, '')
  if (!phone) errors.phone = 'Nhập số điện thoại.'
  else if (!/^(0|\+84)\d{9,10}$/.test(phone)) errors.phone = 'Số điện thoại chưa đúng (ví dụ 0901 234 567).'
  const taxCode = profile.taxCode.trim()
  if (taxCode && !/^\d{10}(-?\d{3})?$/.test(taxCode)) errors.taxCode = 'Mã số thuế gồm 10 số, hoặc 13 số cho đơn vị phụ thuộc (ví dụ 0312345678-001).'
  if (profile.invoiceFooter.length > 200) errors.invoiceFooter = 'Lời cảm ơn tối đa 200 ký tự.'
  return errors
}

export function describeStoreChanges(before: StoreProfile, after: StoreProfile): ChangeLine[] {
  const fields: [keyof StoreProfile, string][] = [
    ['name', 'Tên cửa hàng'],
    ['address', 'Địa chỉ'],
    ['phone', 'Số điện thoại'],
    ['taxCode', 'Mã số thuế'],
    ['invoiceFooter', 'Lời cảm ơn cuối hóa đơn'],
    ['paperSize', 'Khổ in'],
  ]
  return fields
    .filter(([key]) => before[key] !== after[key])
    .map(([key, label]) => ({ label, before: before[key] || EMPTY, after: after[key] || EMPTY }))
}

// ---------- Thông số hệ thống ----------

/** Khóa lỗi/ô nhập của bảng giá vỏ: một khóa cho mỗi trong 8 ô. */
export const salePriceKey = (size: ShellSize) => `shell:sale:${size}`
export const buybackPriceKey = (condition: ShellBuybackCondition, size: ShellSize) => `shell:buyback:${condition}:${size}`

export function validateSystemParameters(parameters: SystemParameters): FieldErrors {
  const errors: FieldErrors = {}
  const requireAmount = (key: string, value: number | null, label: string) => {
    if (value === null) errors[key] = `Nhập ${label}.`
    else if (!Number.isInteger(value) || value < 0) errors[key] = `${label.charAt(0).toLocaleUpperCase('vi')}${label.slice(1)} phải là số tiền nguyên (VND) không âm.`
  }
  for (const size of SHELL_SIZES) {
    requireAmount(salePriceKey(size), parameters.shellPricing.salePrice[size], `giá vỏ bán cho khách (${SHELL_SIZE_LABELS[size].toLocaleLowerCase('vi')})`)
    for (const condition of BUYBACK_CONDITIONS) {
      requireAmount(
        buybackPriceKey(condition, size),
        parameters.shellPricing.buyback[condition][size],
        `giá thu mua vỏ ${BUYBACK_CONDITION_LABELS[condition].toLocaleLowerCase('vi')} (${SHELL_SIZE_LABELS[size].toLocaleLowerCase('vi')})`,
      )
    }
  }
  requireAmount('defaultDebtLimit', parameters.defaultDebtLimit, 'hạn mức nợ mặc định')

  const cycle = parameters.defaultDebtCycleDays
  if (cycle === null) errors.defaultDebtCycleDays = 'Nhập số ngày của kỳ thu nợ.'
  else if (cycle < 1 || cycle > MAX_DEBT_CYCLE_DAYS) errors.defaultDebtCycleDays = `Kỳ thu nợ từ 1 đến ${MAX_DEBT_CYCLE_DAYS} ngày.`

  const reminder = parameters.debtReminderDays
  if (reminder === null) errors.debtReminderDays = 'Nhập số ngày báo trước (nhập 0 nếu chỉ báo khi đến hạn).'
  else if (reminder > MAX_DEBT_CYCLE_DAYS) errors.debtReminderDays = `Báo trước tối đa ${MAX_DEBT_CYCLE_DAYS} ngày.`

  parameters.minStockByCategory.forEach((rule) => {
    if (rule.minQuantity === null) errors[`minStock:${rule.categoryId}`] = `Nhập mức tồn tối thiểu cho ${rule.categoryName}.`
  })
  return errors
}

export function describeParameterChanges(before: SystemParameters, after: SystemParameters): ChangeLine[] {
  const money = (value: number | null) => (value === null ? EMPTY : formatVnd(value))
  const days = (value: number | null) => (value === null ? EMPTY : `${value} ngày`)
  const lines: ChangeLine[] = []
  const push = (label: string, a: string, b: string) => {
    if (a !== b) lines.push({ label, before: a, after: b })
  }
  for (const size of SHELL_SIZES) {
    const sizeLabel = SHELL_SIZE_LABELS[size].toLocaleLowerCase('vi')
    push(`Giá vỏ bán cho khách · ${sizeLabel}`, money(before.shellPricing.salePrice[size]), money(after.shellPricing.salePrice[size]))
    for (const condition of BUYBACK_CONDITIONS) {
      push(
        `Thu mua vỏ ${BUYBACK_CONDITION_LABELS[condition].toLocaleLowerCase('vi')} · ${sizeLabel}`,
        money(before.shellPricing.buyback[condition][size]),
        money(after.shellPricing.buyback[condition][size]),
      )
    }
  }
  push('Hạn mức nợ mặc định', money(before.defaultDebtLimit), money(after.defaultDebtLimit))
  push('Kỳ thu nợ mặc định', days(before.defaultDebtCycleDays), days(after.defaultDebtCycleDays))
  push('Báo trước khi đến hạn', days(before.debtReminderDays), days(after.debtReminderDays))
  after.minStockByCategory.forEach((rule) => {
    const old = before.minStockByCategory.find((item) => item.categoryId === rule.categoryId)
    push(`Tồn tối thiểu · ${rule.categoryName}`, String(old?.minQuantity ?? EMPTY), String(rule.minQuantity ?? EMPTY))
  })
  return lines
}

// ---------- Danh mục ----------

/** Chuyển khoản chưa dùng trong luồng thu tiền (chỉ tiền mặt); nhận diện theo tên, không phân biệt hoa thường và dấu. */
export function isBankTransferName(name: string): boolean {
  const normalized = name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').toLowerCase().replace(/\s+/g, ' ').trim()
  return normalized === 'chuyen khoan' || normalized === 'ck'
}

export function validateCatalogs(editable: { paymentMethods: readonly { id: string; name: string; active: boolean; locked?: boolean }[]; customerGroups: readonly { code: string; description: string }[] }): FieldErrors {
  const errors: FieldErrors = {}
  const seen = new Map<string, string>()
  editable.paymentMethods.forEach((method) => {
    const name = method.name.trim()
    const key = `payment:${method.id}`
    if (method.locked && method.active) errors[key] = 'Hình thức này chưa dùng cho thu tiền mới (để giai đoạn sau).'
    else if (!method.locked && isBankTransferName(name)) errors[key] = 'Chuyển khoản để giai đoạn sau, chưa thêm làm hình thức thu tiền mới.'
    else if (!name) errors[key] = 'Nhập tên hình thức thanh toán.'
    else if (name.length > 50) errors[key] = 'Tối đa 50 ký tự.'
    else if (seen.has(name.toLocaleLowerCase('vi'))) errors[key] = 'Tên này đã có trong danh sách.'
    else seen.set(name.toLocaleLowerCase('vi'), method.id)
  })
  if (!editable.paymentMethods.some((method) => method.active && !method.locked)) errors.paymentMethods = 'Cần ít nhất một hình thức thanh toán đang dùng.'
  editable.customerGroups.forEach((group) => {
    if (group.description.length > 200) errors[`group:${group.code}`] = 'Mô tả tối đa 200 ký tự.'
  })
  return errors
}

// ---------- Người giao hàng ----------

export function validateDeliveryPerson(input: { fullName: string; phone: string }): FieldErrors {
  const errors: FieldErrors = {}
  const name = input.fullName.trim()
  if (!name) errors.fullName = 'Nhập họ tên người giao.'
  else if (name.length > 80) errors.fullName = 'Họ tên tối đa 80 ký tự.'
  const phone = input.phone.replace(/[\s.-]/g, '')
  if (phone && !/^(0|\+84)\d{9,10}$/.test(phone)) errors.phone = 'Số điện thoại chưa đúng (ví dụ 0901 234 567), hoặc để trống.'
  return errors
}

export function hasErrors(errors: FieldErrors): boolean {
  return Object.keys(errors).length > 0
}