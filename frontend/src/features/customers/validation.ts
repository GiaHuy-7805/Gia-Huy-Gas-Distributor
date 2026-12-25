import type { FieldErrors } from '../../shared/api/types'
import { addDaysIso, isIsoDate } from '../../shared/utils/date'
import { dateRangesOverlap, MAX_COLLECTION_PERIOD_DAYS, normalizePhone } from './rules'
import type {
  AgreedPriceInput,
  AgreedPriceMode,
  CreditTerms,
  CustomerGroup,
  CustomerInput,
  ShellCondition,
  ShellDeclaration,
  ShellDeclarationStatus,
} from './types'

export interface ShellFormValues {
  status: ShellDeclarationStatus
  quantity: number | null
  condition: ShellCondition | null
  inspected: boolean
  note: string
}

export interface AgreedPriceFormRow {
  /** Khóa React ổn định, không gửi lên server. */
  key: string
  productId: string
  mode: AgreedPriceMode
  value: number | null
  note: string
  startDate: string
  /** Chuỗi rỗng = chưa đặt ngày hết hiệu lực. */
  endDate: string
}

export interface CustomerFormValues {
  name: string
  contactPerson: string
  phone: string
  address: string
  note: string
  group: CustomerGroup
  allowCredit: boolean
  creditLimit: number | null
  collectionPeriodDays: number | null
  paymentDueDays: number | null
  shell: ShellFormValues
  agreedPrices: AgreedPriceFormRow[]
}

export interface ValidationContext {
  mode: 'create' | 'edit'
  /** Ngày hôm nay `yyyy-MM-dd` (giờ Việt Nam). */
  today: string
  /** Giá mặc định theo sản phẩm, để kiểm tra mức giảm nhỏ hơn giá. */
  defaultPrices: Readonly<Record<string, number>>
}

export interface ValidationResult {
  errors: FieldErrors
  profile: CustomerInput | null
  shell: ShellDeclaration | null
  agreedPrices: AgreedPriceInput[]
}

export const NAME_MAX = 150
export const ADDRESS_MAX = 255
export const NOTE_MAX = 1000

export function emptyShellForm(): ShellFormValues {
  return { status: 'KHONG_CO', quantity: null, condition: null, inspected: false, note: '' }
}

function isPositiveInteger(value: number | null): value is number {
  return value !== null && Number.isInteger(value) && value > 0
}

function validateCredit(values: CustomerFormValues, errors: FieldErrors): CreditTerms {
  if (values.group === 'VANG_LAI' || !values.allowCredit) {
    return { allowCredit: false, creditLimit: 0, debtMode: 'TUNG_DON', collectionPeriodDays: null, paymentDueDays: null }
  }

  if (values.creditLimit !== null && (!Number.isInteger(values.creditLimit) || values.creditLimit < 0)) {
    errors.creditLimit = 'Hạn mức nợ không được âm.'
  }

  let collectionPeriodDays: number | null = null
  let paymentDueDays: number | null = null

  if (values.group === 'LE') {
    if (values.collectionPeriodDays !== null) {
      if (!isPositiveInteger(values.collectionPeriodDays)) {
        errors.collectionPeriodDays = 'Nhập kỳ thu nợ (số ngày).'
      } else if (values.collectionPeriodDays > MAX_COLLECTION_PERIOD_DAYS) {
        errors.collectionPeriodDays = `Kỳ thu nợ không quá ${MAX_COLLECTION_PERIOD_DAYS} ngày (BR-11).`
      } else {
        collectionPeriodDays = values.collectionPeriodDays
      }
    }
  } else if (values.paymentDueDays !== null) {
    if (!isPositiveInteger(values.paymentDueDays)) {
      errors.paymentDueDays = 'Nhập số ngày thanh toán cho mỗi đơn.'
    } else {
      paymentDueDays = values.paymentDueDays
    }
  }

  return {
    allowCredit: true,
    creditLimit: values.creditLimit ?? 0,
    collectionPeriodDays,
    paymentDueDays,
  }
}

function validateShell(shell: ShellFormValues, errors: FieldErrors): ShellDeclaration {
  const note = shell.note.trim()
  if (note.length > NOTE_MAX) errors['shell.note'] = `Ghi chú tối đa ${NOTE_MAX} ký tự.`

  if (shell.status === 'KHONG_CO') {
    return { status: 'KHONG_CO', quantity: 0, condition: null, inspected: false, note }
  }

  if (!isPositiveInteger(shell.quantity)) errors['shell.quantity'] = 'Nhập số vỏ khách có (ít nhất 1).'

  if (shell.status === 'CO_CHUA_MANG') {
    return { status: 'CO_CHUA_MANG', quantity: shell.quantity ?? 0, condition: null, inspected: false, note }
  }

  if (shell.condition === null) {
    errors['shell.condition'] = 'Chọn tình trạng vỏ khách mang theo.'
  } else if (shell.condition === 'DUNG_DUOC' && !shell.inspected) {
    errors['shell.inspected'] = 'Cần xác nhận nhân viên đã kiểm tra vỏ trực tiếp trước khi coi là dùng được.'
  } else if (shell.condition === 'KHONG_DAT' && note === '') {
    errors['shell.note'] = 'Vỏ không đạt không được nhận: ghi rõ lý do (BR-05).'
  }

  return {
    status: 'CO_MANG_THEO',
    quantity: shell.quantity ?? 0,
    condition: shell.condition,
    inspected: shell.condition === 'DUNG_DUOC' && shell.inspected,
    note,
  }
}

/** Kiểm tra một dòng giá thỏa thuận. `prefix` là phần đầu khóa lỗi, ví dụ `prices.0`. */
export function validateAgreedPriceRow(
  row: AgreedPriceFormRow,
  prefix: string,
  ctx: Pick<ValidationContext, 'today' | 'defaultPrices'>,
  errors: FieldErrors,
): AgreedPriceInput | null {
  const before = Object.keys(errors).length

  if (row.productId === '') errors[`${prefix}.productId`] = 'Chọn sản phẩm.'

  if (!isPositiveInteger(row.value)) {
    errors[`${prefix}.value`] = row.mode === 'GIA_CO_DINH' ? 'Nhập đơn giá thỏa thuận lớn hơn 0.' : 'Nhập số tiền giảm lớn hơn 0.'
  } else if (row.mode === 'GIAM_THEO_DON_VI') {
    const defaultPrice = ctx.defaultPrices[row.productId]
    if (defaultPrice !== undefined && row.value >= defaultPrice) {
      errors[`${prefix}.value`] = 'Mức giảm phải nhỏ hơn giá mặc định của sản phẩm.'
    }
  }

  if (!isIsoDate(row.startDate)) {
    errors[`${prefix}.startDate`] = 'Chọn ngày bắt đầu hiệu lực.'
  } else if (row.startDate < ctx.today) {
    errors[`${prefix}.startDate`] =
      'Ngày bắt đầu không được ở quá khứ. Giá mới được thêm kèm ngày áp dụng, giá cũ giữ trong lịch sử (BR-25).'
  }

  if (row.endDate !== '') {
    if (!isIsoDate(row.endDate)) errors[`${prefix}.endDate`] = 'Ngày hết hiệu lực không hợp lệ.'
    else if (isIsoDate(row.startDate) && row.endDate < row.startDate) {
      errors[`${prefix}.endDate`] = 'Ngày hết hiệu lực phải từ ngày bắt đầu trở đi.'
    }
  }

  if (Object.keys(errors).length > before || row.value === null) return null
  return {
    productId: row.productId,
    mode: row.mode,
    value: row.value,
    note: row.note.trim(),
    startDate: row.startDate,
    endDate: row.endDate === '' ? null : row.endDate,
  }
}

/** Hai dòng cùng sản phẩm có khoảng hiệu lực giao nhau là trùng giá. */
function flagOverlappingRows(inputs: (AgreedPriceInput | null)[], errors: FieldErrors): void {
  for (let i = 0; i < inputs.length; i += 1) {
    for (let j = i + 1; j < inputs.length; j += 1) {
      const a = inputs[i]
      const b = inputs[j]
      if (a && b && a.productId === b.productId && dateRangesOverlap(a, b)) {
        errors[`prices.${j}.startDate`] = 'Trùng khoảng hiệu lực với một dòng giá khác của cùng sản phẩm.'
      }
    }
  }
}

export function validateCustomerForm(values: CustomerFormValues, ctx: ValidationContext): ValidationResult {
  const errors: FieldErrors = {}

  const name = values.name.trim()
  if (name.length < 2) errors.name = 'Nhập tên khách (ít nhất 2 ký tự).'
  else if (name.length > NAME_MAX) errors.name = `Tên tối đa ${NAME_MAX} ký tự.`

  const phone = normalizePhone(values.phone.trim())
  if (values.phone.trim() === '') errors.phone = 'Nhập số điện thoại.'
  else if (phone === null) errors.phone = 'Số điện thoại không hợp lệ (ví dụ 0912 345 678).'

  const address = values.address.trim()
  if (address.length > ADDRESS_MAX) errors.address = `Địa chỉ tối đa ${ADDRESS_MAX} ký tự.`

  const note = values.note.trim()
  if (note.length > NOTE_MAX) errors.note = `Ghi chú tối đa ${NOTE_MAX} ký tự.`

  const contactPerson = values.contactPerson.trim()
  if (contactPerson.length > NAME_MAX) errors.contactPerson = `Tối đa ${NAME_MAX} ký tự.`

  const credit = validateCredit(values, errors)

  let shell: ShellDeclaration | null = null
  let agreedPrices: AgreedPriceInput[] = []

  if (ctx.mode === 'create') {
    shell = validateShell(values.shell, errors)
    if (values.group === 'QUAN') {
      const inputs = values.agreedPrices.map((row, index) => validateAgreedPriceRow(row, `prices.${index}`, ctx, errors))
      flagOverlappingRows(inputs, errors)
      agreedPrices = inputs.filter((input): input is AgreedPriceInput => input !== null)
    }
  }

  if (Object.keys(errors).length > 0 || phone === null) {
    return { errors, profile: null, shell: null, agreedPrices: [] }
  }

  return {
    errors,
    profile: { name, contactPerson, phone, address, note, group: values.group, credit },
    shell,
    agreedPrices,
  }
}

/** Dòng giá mặc định cho form: bắt đầu từ hôm nay, chưa chọn sản phẩm. */
export function emptyAgreedPriceRow(key: string, today: string): AgreedPriceFormRow {
  return { key, productId: '', mode: 'GIA_CO_DINH', value: null, note: '', startDate: today, endDate: '' }
}

export function dayBefore(isoDate: string): string {
  return addDaysIso(isoDate, -1)
}
